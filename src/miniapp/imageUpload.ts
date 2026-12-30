function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read file"));
    };
    reader.onerror = () => reject(new Error("FileReader failed"));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image"));
    img.src = src;
  });
}

function isProbablyImageFile(file: File): boolean {
  const mime = (file.type || "").toLowerCase();
  if (mime.startsWith("image/")) return true;
  if (mime === "" || mime === "application/octet-stream") {
    const name = (file.name || "").toLowerCase();
    if (!name) return true;
    return /\.(png|jpe?g|webp|gif|bmp|heic|heif|avif|svg)$/.test(name) || !name.includes(".");
  }
  return false;
}

async function decodeDrawableImage(
  file: File
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number) => void; cleanup?: () => void; dataUrl?: string }> {
  if (!isProbablyImageFile(file)) {
    throw new Error("NOT_IMAGE");
  }

  // Primary path: FileReader -> Image (most reliable in Telegram WKWebView / iOS Safari).
  try {
    const dataUrl = await readFileAsDataUrl(file);
    const img = await loadImageElement(dataUrl);
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      return {
        width: img.naturalWidth,
        height: img.naturalHeight,
        dataUrl,
        draw: (ctx, sx, sy, sw, sh, dx, dy, dw, dh) =>
          ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh),
      };
    }
  } catch {
    // Fall through to createImageBitmap if available.
  }

  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, sx, sy, sw, sh, dx, dy, dw, dh) =>
          ctx.drawImage(bitmap, sx, sy, sw, sh, dx, dy, dw, dh),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall through to object URL fallback.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, sx, sy, sw, sh, dx, dy, dw, dh) =>
        ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

/**
 * Center-crops and compresses an uploaded image to a 280x280 JPEG data URL
 * suitable for storing safely in localStorage and displaying in avatar frames.
 */
export async function compressAvatarFile(file: File): Promise<string> {
  const source = await decodeDrawableImage(file);
  try {
    const size = 280;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      if (source.dataUrl && file.size < 250_000) return source.dataUrl;
      throw new Error("CANVAS_UNAVAILABLE");
    }

    const side = Math.min(source.width, source.height);
    const sx = (source.width - side) / 2;
    const sy = (source.height - side) / 2;
    source.draw(ctx, sx, sy, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    source.cleanup?.();
  }
}

/**
 * Resizes and compresses an uploaded profile background image to fit reliably
 * inside localStorage while remaining crisp on mobile screens.
 */
export async function compressBannerFile(file: File): Promise<string> {
  const source = await decodeDrawableImage(file);
  try {
    const maxW = 860;
    const maxH = 480;
    const ratio = Math.min(1, maxW / source.width, maxH / source.height);
    const w = Math.max(1, Math.round(source.width * ratio));
    const h = Math.max(1, Math.round(source.height * ratio));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      if (source.dataUrl && file.size < 400_000) return source.dataUrl;
      throw new Error("CANVAS_UNAVAILABLE");
    }

    source.draw(ctx, 0, 0, source.width, source.height, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", 0.74);
  } finally {
    source.cleanup?.();
  }
}

export function isVideoMediaUrl(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim().toLowerCase();
  if (trimmed.startsWith("data:video/")) return true;
  if (/[?&]t=video(&|#|$)/.test(trimmed)) return true;
  return /\.(mp4|webm)(\?|#|$)/.test(trimmed);
}

export function isGifFile(file: File): boolean {
  const mime = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();
  return mime === "image/gif" || name.endsWith(".gif");
}

export function isVideoFile(file: File): boolean {
  const mime = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();
  return mime.startsWith("video/") || /\.(mp4|webm|mov)$/.test(name);
}

function getVideoDurationSeconds(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    const cleanup = () => {
      URL.revokeObjectURL(url);
      video.removeAttribute("src");
    };
    video.onloadedmetadata = () => {
      const dur = video.duration;
      cleanup();
      if (Number.isFinite(dur) && dur > 0) resolve(dur);
      else reject(new Error("INVALID_VIDEO"));
    };
    video.onerror = () => {
      cleanup();
      reject(new Error("INVALID_VIDEO"));
    };
    video.src = url;
  });
}

/**
 * Validates and encodes GIF or short video (<= 20s) for avatar/banner.
 * Throws typed error messages: "VIDEO_TOO_LONG", "VIDEO_TOO_LARGE", "INVALID_VIDEO", "UNSUPPORTED_VIDEO".
 */
export async function readAnimatedMediaFile(
  file: File,
  kind: "avatar" | "banner"
): Promise<string> {
  const maxBytes = kind === "avatar" ? 1_650_000 : 2_350_000;
  if (isGifFile(file)) {
    if (file.size > maxBytes) {
      throw new Error("VIDEO_TOO_LARGE");
    }
    return readFileAsDataUrl(file);
  }
  if (isVideoFile(file)) {
    const mime = (file.type || "").toLowerCase();
    if (mime && mime !== "video/mp4" && mime !== "video/webm") {
      throw new Error("UNSUPPORTED_VIDEO");
    }
    const duration = await getVideoDurationSeconds(file);
    if (duration > 20.5) {
      throw new Error("VIDEO_TOO_LONG");
    }
    if (file.size > maxBytes) {
      throw new Error("VIDEO_TOO_LARGE");
    }
    const rawDataUrl = await readFileAsDataUrl(file);
    if (rawDataUrl.startsWith("data:video/mp4;") || rawDataUrl.startsWith("data:video/webm;")) {
      return rawDataUrl;
    }
    throw new Error("UNSUPPORTED_VIDEO");
  }
  throw new Error("NOT_MEDIA");
}


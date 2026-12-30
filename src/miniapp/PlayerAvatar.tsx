import { Bot, User } from "lucide-react";
import { isVideoMediaUrl } from "./imageUpload";
import { getFrameById } from "./shopCatalog";

interface PlayerAvatarProps {
  name?: string;
  photoUrl?: string | null;
  frameId?: string | null;
  isBot?: boolean;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  /** When provided with a frame, scales the outer frame so the inner avatar stays close to this pixel size */
  targetAvatarPx?: number;
  minFramePx?: number;
  maxFramePx?: number;
  className?: string;
}

const SIZE_MAP = {
  xs: "h-7 w-7",
  sm: "h-9 w-9",
  md: "h-12 w-12",
  lg: "h-16 w-16",
  xl: "h-28 w-28",
};

export function PlayerAvatar({
  name,
  photoUrl,
  frameId,
  isBot = false,
  size = "md",
  targetAvatarPx,
  minFramePx,
  maxFramePx,
  className = "",
}: PlayerAvatarProps) {
  const frame = getFrameById(frameId);
  const scale = frame?.avatarScale ?? 0.6;
  const pct = `${(scale * 100).toFixed(2)}%`;

  const innerContent = photoUrl ? (
    isVideoMediaUrl(photoUrl) ? (
      <video
        src={photoUrl}
        autoPlay
        loop
        muted
        playsInline
        className="h-full w-full select-none object-cover"
      />
    ) : (
      <img
        src={photoUrl}
        alt={name || (isBot ? "𝒍𝒐𝒌𝒊" : "player")}
        referrerPolicy="no-referrer"
        draggable={false}
        className="h-full w-full select-none object-cover"
      />
    )
  ) : isBot ? (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-violet-500 via-purple-600 to-fuchsia-600 text-white">
      <Bot className="h-[52%] w-[52%]" />
    </div>
  ) : (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-violet-400/25 to-indigo-500/35 text-violet-200">
      <User className="h-[52%] w-[52%]" />
    </div>
  );

  if (frame) {
    const leftPct = `${((frame.avatarOffsetX ?? 0.5) * 100).toFixed(2)}%`;
    const topPct = `${((frame.avatarOffsetY ?? 0.5) * 100).toFixed(2)}%`;
    let dynamicBoxPx: number | undefined;
    if (typeof targetAvatarPx === "number" && targetAvatarPx > 0) {
      let computed = Math.round(targetAvatarPx / scale);
      if (typeof minFramePx === "number") computed = Math.max(minFramePx, computed);
      if (typeof maxFramePx === "number") computed = Math.min(maxFramePx, computed);
      dynamicBoxPx = computed;
    }

    return (
      <div
        className={`relative shrink-0 select-none ${dynamicBoxPx ? "" : SIZE_MAP[size]} ${className}`}
        style={dynamicBoxPx ? { width: dynamicBoxPx, height: dynamicBoxPx } : undefined}
        aria-label={name}
      >
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-[#0d0a1a]"
          style={{ left: leftPct, top: topPct, width: pct, height: pct }}
        >
          {innerContent}
        </div>
        <img
          src={frame.image}
          alt={frame.name}
          draggable={false}
          className={`pointer-events-none relative z-10 h-full w-full select-none object-contain ${
            frame.transparent ? "" : "mix-blend-screen"
          }`}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-full ring-2 ring-violet-400/35 bg-[#1a1333] ${SIZE_MAP[size]} ${className}`}
      aria-label={name}
    >
      {innerContent}
    </div>
  );
}

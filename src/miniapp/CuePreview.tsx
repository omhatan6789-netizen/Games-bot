import { useEffect, useRef } from "react";
import { drawCueStickCanvas, type PoolCueSpec } from "../games/pool/game/poolCues";
import { POOL_CUE_SPRITE_URLS } from "../games/pool/game/poolCueSprites";

interface CuePreviewProps {
  cue: PoolCueSpec;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function CuePreview({ cue, size = "md", className = "" }: CuePreviewProps) {
  const spriteUrl = POOL_CUE_SPRITE_URLS[cue.id];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const dims =
    size === "lg"
      ? { w: 240, h: 32, imgClass: "h-16 max-w-[260px]" }
      : size === "sm"
        ? { w: 132, h: 20, imgClass: "h-9 max-w-[140px]" }
        : { w: 152, h: 24, imgClass: "h-12 max-w-[152px] -rotate-12 group-hover:scale-105" };

  useEffect(() => {
    if (spriteUrl) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = dims.w * dpr;
    canvas.height = dims.h * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, dims.w, dims.h);
    ctx.save();
    ctx.translate(6, dims.h / 2);
    drawCueStickCanvas(ctx, cue, 0, dims.w - 12);
    ctx.restore();
  }, [cue, spriteUrl, dims.w, dims.h]);

  if (spriteUrl) {
    return (
      <img
        src={spriteUrl}
        alt={cue.nameAr}
        draggable={false}
        referrerPolicy="no-referrer"
        className={`w-full select-none object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)] transition-transform duration-200 ${dims.imgClass} ${className}`}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      style={{ width: dims.w, height: dims.h }}
      className={`block max-w-full transition-transform duration-200 ${
        size === "md" ? "-rotate-12 group-hover:scale-105" : ""
      } ${className}`}
    />
  );
}

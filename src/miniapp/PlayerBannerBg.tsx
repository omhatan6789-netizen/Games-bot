import { isVideoMediaUrl } from "./imageUpload";

interface PlayerBannerBgProps {
  src?: string | null;
  className?: string;
  overlayClassName?: string;
}

/**
 * Renders a player's custom background (static image, GIF, or looping muted video)
 * inside a positioned card container so it looks crisp for every player & spectator.
 */
export function PlayerBannerBg({
  src,
  className = "opacity-45",
  overlayClassName = "bg-black/35",
}: PlayerBannerBgProps) {
  if (!src) return null;
  const isVideo = isVideoMediaUrl(src);

  return (
    <>
      {isVideo ? (
        <video
          src={src}
          autoPlay
          loop
          muted
          playsInline
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${className}`}
        />
      ) : (
        <img
          src={src}
          alt=""
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${className}`}
        />
      )}
      {overlayClassName && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${overlayClassName}`}
        />
      )}
    </>
  );
}

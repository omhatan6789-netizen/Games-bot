import carrierImg from "../../assets/images/battleship/carrier.png";
import battleshipImg from "../../assets/images/battleship/battleship.png";
import cruiserImg from "../../assets/images/battleship/cruiser.png";
import boatAImg from "../../assets/images/battleship/boat_a.png";
import boatBImg from "../../assets/images/battleship/boat_b.png";

export type ShipKind = "carrier" | "battleship" | "cruiser" | "destroyer" | "boat";

interface ShipArtworkProps {
  kind: ShipKind;
  /** True when laid horizontally (cols > rows) */
  horizontal: boolean;
}

// Exact 10x10 fleet proportions matching the user's numbered image:
// carrier: 5x2 (10), battleship: 5x1 (5), cruiser: 4x1 (4), destroyer: 3x1 (3), boat: 2x1 (2) x2
const SHIP_SPEC: Record<ShipKind, { len: number; thick: number; src: string }> = {
  carrier: { len: 5, thick: 2, src: carrierImg },
  battleship: { len: 5, thick: 1, src: battleshipImg },
  cruiser: { len: 4, thick: 1, src: cruiserImg },
  destroyer: { len: 3, thick: 1, src: boatBImg },
  boat: { len: 2, thick: 1, src: boatAImg },
};

/**
 * Renders the ornate top-down golden warship sprites with crisp transparent cutouts.
 * Even when sunk, ships stay 100% opaque and vivid (matching IMG_8393) — only the red
 * target crosshair discs render over every hit cell.
 */
export function ShipArtwork({ kind, horizontal }: ShipArtworkProps) {
  const { len, thick, src } = SHIP_SPEC[kind];

  return (
    <div className="pointer-events-none relative flex h-full w-full items-center justify-center">
      <img
        src={src}
        alt=""
        draggable={false}
        className={`select-none object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.48)] ${
          horizontal ? "-rotate-90 shrink-0" : "h-full w-full"
        }`}
        style={
          horizontal
            ? {
                width: `${(thick / len) * 100}%`,
                height: `${(len / thick) * 100}%`,
                maxWidth: "none",
                maxHeight: "none",
              }
            : undefined
        }
      />
    </div>
  );
}

import { useId } from "react";
import type { PieceColor, PieceType } from "./chessEngine";

interface ChessPieceSvgProps {
  type: PieceType;
  color: PieceColor;
  className?: string;
}

/**
 * Photorealistic 3D turned Staunton wooden chess pieces modeled directly after IMG_8198:
 * - White: warm natural maple wood (#fdf1d4 -> #e7cb93 -> #9c7442)
 * - Black: rich roasted dark walnut wood (#7c553b -> #4a2d1b -> #1c0f07)
 * Both feature lathe-turned horizontal shading, subtle carved collar rings, and soft ground shadows.
 */
export function ChessPieceSvg({
  type,
  color,
  className = "h-full w-full",
}: ChessPieceSvgProps) {
  const uid = useId();
  const isWhite = color === "w";
  const id = `cw-${color}-${uid.replace(/:/g, "")}`;
  const bodyGrad = `url(#${id}-body)`;
  const headGrad = `url(#${id}-head)`;
  const rimColor = isWhite ? "#fff6e2" : "#9c7355";
  const grooveColor = isWhite ? "#8b6334" : "#150a04";
  const outlineColor = isWhite ? "#6e4b25" : "#120904";

  return (
    <svg
      viewBox="0 0 64 64"
      className={`${className} select-none`}
      aria-hidden="true"
    >
      <defs>
        {/* Horizontal cylindrical lathe wood gradient */}
        <linearGradient id={`${id}-body`} x1="0%" y1="0%" x2="100%" y2="0%">
          {isWhite ? (
            <>
              <stop offset="0%" stopColor="#c9a56d" />
              <stop offset="22%" stopColor="#faecd0" />
              <stop offset="46%" stopColor="#ead09b" />
              <stop offset="76%" stopColor="#b98e57" />
              <stop offset="100%" stopColor="#896134" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#462b1b" />
              <stop offset="22%" stopColor="#7a5439" />
              <stop offset="46%" stopColor="#563621" />
              <stop offset="76%" stopColor="#2e1b0f" />
              <stop offset="100%" stopColor="#160c06" />
            </>
          )}
        </linearGradient>

        {/* Radial spherical wood highlight for rounded crowns/heads */}
        <radialGradient id={`${id}-head`} cx="34%" cy="28%" r="72%">
          {isWhite ? (
            <>
              <stop offset="0%" stopColor="#fff7e6" />
              <stop offset="38%" stopColor="#ebd19d" />
              <stop offset="78%" stopColor="#b78c54" />
              <stop offset="100%" stopColor="#875f32" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#8c6244" />
              <stop offset="38%" stopColor="#553520" />
              <stop offset="78%" stopColor="#2d1a0f" />
              <stop offset="100%" stopColor="#140a05" />
            </>
          )}
        </radialGradient>
      </defs>

      {/* Soft grounded wood shadow on board square */}
      <ellipse cx="33" cy="56.5" rx="19" ry="4.2" fill="rgba(18, 9, 3, 0.42)" />

      {type === "p" && (
        <g stroke={outlineColor} strokeWidth="0.9" strokeLinejoin="round">
          {/* Base plinth */}
          <path
            d="M15.5 55.5h33c0-3.2-2.2-5.4-5.2-6.2l-.6-2.4H21.3l-.6 2.4c-3 .8-5.2 3-5.2 6.2z"
            fill={bodyGrad}
          />
          {/* Turned concave pedestal stem */}
          <path
            d="M21.8 46.9c3.2-5.6 4.6-12.1 4.2-18.8h12c-.4 6.7 1 13.2 4.2 18.8H21.8z"
            fill={bodyGrad}
          />
          {/* Neck collar ring */}
          <ellipse cx="32" cy="28.1" rx="8.4" ry="2.6" fill={bodyGrad} />
          {/* Sphere head */}
          <circle cx="32" cy="18.6" r="9.3" fill={headGrad} />
          {/* Turned groove highlights */}
          <path d="M21.2 46.9h21.6" stroke={grooveColor} strokeWidth="1" fill="none" />
          <path d="M18.2 52.3h27.6" stroke={grooveColor} strokeWidth="0.9" fill="none" />
          <path d="M19.5 51.4h25" stroke={rimColor} strokeWidth="0.55" opacity="0.45" fill="none" />
          <path d="M26 27.6c3.8 1.2 8.2 1.2 12 0" stroke={grooveColor} strokeWidth="0.9" fill="none" />
        </g>
      )}

      {type === "r" && (
        <g stroke={outlineColor} strokeWidth="0.9" strokeLinejoin="round">
          {/* Wide turned base */}
          <path
            d="M13.5 55.5h37c0-3.5-2.6-5.8-6-6.6l-.8-3.4H20.3l-.8 3.4c-3.4.8-6 3.1-6 6.6z"
            fill={bodyGrad}
          />
          {/* Tapered castle shaft */}
          <path
            d="M20.5 45.5l2.2-21h18.6l2.2 21h-23z"
            fill={bodyGrad}
          />
          {/* Upper crown band */}
          <path
            d="M17.2 21.5l4.2 3.2h21.2l4.2-3.2v-9.6h-5.6v3.6h-4.4v-3.6h-9.6v3.6h-4.4v-3.6h-5.6v9.6z"
            fill={bodyGrad}
          />
          {/* Turned grooves & bevels */}
          <path d="M17.6 21.4h28.8" stroke={grooveColor} strokeWidth="1.1" fill="none" />
          <path d="M22.2 25h19.6" stroke={rimColor} strokeWidth="0.55" opacity="0.45" fill="none" />
          <path d="M20.2 45.5h23.6" stroke={grooveColor} strokeWidth="1.1" fill="none" />
          <path d="M16.5 52h31" stroke={grooveColor} strokeWidth="1" fill="none" />
          <path d="M18.2 51.1h27.6" stroke={rimColor} strokeWidth="0.45" opacity="0.45" fill="none" />
        </g>
      )}

      {type === "n" && (
        <g stroke={outlineColor} strokeWidth="0.95" strokeLinejoin="round" strokeLinecap="round">
          {/* Turned circular wooden base */}
          <path
            d="M14 55.5h36c0-3.3-2.5-5.5-5.8-6.3l-.6-2.9H20.4l-.6 2.9c-3.3.8-5.8 3-5.8 6.3z"
            fill={bodyGrad}
          />
          {/* Sculpted left-facing horse neck + head + arched mane */}
          <path
            d="M21.2 46.3c1-6.8 5.2-10.2 9.4-13.2-1.2-1.3-3.1-1-5.2.3-2.8 1.8-6.5 3.6-9.2 1.2-1.8-1.6-2-4.6-.4-7.4 2.2-3.8 5.4-6.8 9.2-9.6l1.3-6.1c2.4 1 3.7 2.8 4.4 4.7 1.3-1.4 2.6-2.7 3.9-3.6.9 1.6 1.2 3.2 1 4.9 6.6 2.1 11.4 9.1 11.8 19.6l.6 9.2H21.2z"
            fill={headGrad}
          />
          {/* Carved mane ridge & shadow contour */}
          <path
            d="M34.2 15.8c6.2 2.9 10.6 9.6 11.1 20.1l.4 8.2"
            stroke={grooveColor}
            strokeWidth="2.2"
            fill="none"
            opacity="0.7"
          />
          <path
            d="M33.2 18.8c4.4 2.8 7.5 8.2 8 15.6"
            stroke={rimColor}
            strokeWidth="0.9"
            fill="none"
            opacity="0.4"
          />
          {/* Jaw & cheek sculpt */}
          <path
            d="M29.6 32.8c-2.8-1.2-5.4-1.6-8.6-.5"
            stroke={grooveColor}
            strokeWidth="1.2"
            fill="none"
          />
          {/* Nostril & carved eye */}
          <ellipse cx="18.2" cy="30.6" rx="1.2" ry="0.9" transform="rotate(-25 18.2 30.6)" fill={grooveColor} stroke="none" />
          <circle cx="24.5" cy="21.5" r="1.4" fill={grooveColor} stroke="none" />
          <circle cx="24.1" cy="21.1" r="0.45" fill={rimColor} stroke="none" opacity="0.75" />
          {/* Base grooves */}
          <path d="M20.2 46.3h23.6" stroke={grooveColor} strokeWidth="1" fill="none" />
          <path d="M16.8 52.1h30.4" stroke={grooveColor} strokeWidth="1" fill="none" />
          <path d="M18.4 51.2h27.2" stroke={rimColor} strokeWidth="0.45" opacity="0.45" fill="none" />
        </g>
      )}

      {type === "b" && (
        <g stroke={outlineColor} strokeWidth="0.9" strokeLinejoin="round">
          {/* Base plinth */}
          <path
            d="M14 55.5h36c0-3.3-2.5-5.5-5.8-6.3l-.8-3.2H20.6l-.8 3.2c-3.3.8-5.8 3-5.8 6.3z"
            fill={bodyGrad}
          />
          {/* Flared bell pedestal */}
          <path
            d="M21 46c2.6-4.4 4.2-9.5 4.4-14.5h13.2c.2 5 1.8 10.1 4.4 14.5H21z"
            fill={bodyGrad}
          />
          {/* Double collar rings */}
          <ellipse cx="32" cy="31.5" rx="9.4" ry="2.6" fill={bodyGrad} />
          <ellipse cx="32" cy="29" rx="7.6" ry="1.9" fill={bodyGrad} />
          {/* Mitre rounded teardrop head */}
          <path
            d="M32 10.5c-5.6 4.8-9.8 10.2-9.8 14.8 0 3.2 2.2 4.6 4.4 4.9h10.8c2.2-.3 4.4-1.7 4.4-4.9 0-4.6-4.2-10-9.8-14.8z"
            fill={headGrad}
          />
          {/* Finial wooden sphere */}
          <circle cx="32" cy="8.2" r="2.7" fill={headGrad} />
          {/* Carved diagonal mitre notch */}
          <path
            d="M34.2 14.6l5.6 5.4"
            stroke={grooveColor}
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />
          {/* Turned grooves */}
          <path d="M24 31.4h16" stroke={grooveColor} strokeWidth="1" fill="none" />
          <path d="M20.6 46h22.8" stroke={grooveColor} strokeWidth="1" fill="none" />
          <path d="M16.8 52.1h30.4" stroke={grooveColor} strokeWidth="1" fill="none" />
          <path d="M18.4 51.2h27.2" stroke={rimColor} strokeWidth="0.45" opacity="0.45" fill="none" />
        </g>
      )}

      {type === "q" && (
        <g stroke={outlineColor} strokeWidth="0.9" strokeLinejoin="round">
          {/* Base plinth */}
          <path
            d="M12.5 55.5h39c0-3.5-2.6-5.7-6.2-6.5l-1-3.6H19.7l-1 3.6c-3.6.8-6.2 3-6.2 6.5z"
            fill={bodyGrad}
          />
          {/* Graceful curved waist */}
          <path
            d="M20.2 45.4c2.4-4.5 3.6-10.2 3.2-15.6h17.2c-.4 5.4.8 11.1 3.2 15.6H20.2z"
            fill={bodyGrad}
          />
          {/* Turned collar ring */}
          <ellipse cx="32" cy="29.8" rx="10.2" ry="2.6" fill={bodyGrad} />
          {/* Flared crown points */}
          <path
            d="M22.2 28.8L16.2 15l9.4 7.8L25 11.4l6 10.6 1-11.8 1 11.8 6-10.6-.6 11.4 9.4-7.8-6 13.8H22.2z"
            fill={headGrad}
          />
          {/* Crown wooden pearls */}
          <circle cx="15.8" cy="14.2" r="2.2" fill={headGrad} />
          <circle cx="24.6" cy="10.5" r="2.2" fill={headGrad} />
          <circle cx="32" cy="8.8" r="2.5" fill={headGrad} />
          <circle cx="39.4" cy="10.5" r="2.2" fill={headGrad} />
          <circle cx="48.2" cy="14.2" r="2.2" fill={headGrad} />
          {/* Turned grooves */}
          <path d="M22.6 29.6h18.8" stroke={grooveColor} strokeWidth="1.1" fill="none" />
          <path d="M23.6 32.8h16.8" stroke={rimColor} strokeWidth="0.5" opacity="0.45" fill="none" />
          <path d="M19.8 45.4h24.4" stroke={grooveColor} strokeWidth="1.1" fill="none" />
          <path d="M15.8 52h32.4" stroke={grooveColor} strokeWidth="1" fill="none" />
          <path d="M17.5 51.1h29" stroke={rimColor} strokeWidth="0.45" opacity="0.45" fill="none" />
        </g>
      )}

      {type === "k" && (
        <g stroke={outlineColor} strokeWidth="0.9" strokeLinejoin="round">
          {/* Carved wooden cross finial */}
          <path
            d="M29.8 5.2h4.4v3.4h3.5v4.1h-3.5v3.8h-4.4v-3.8h-3.5V8.6h3.5V5.2z"
            fill={headGrad}
          />
          {/* Base plinth */}
          <path
            d="M12.2 55.5h39.6c0-3.5-2.7-5.8-6.4-6.6l-1-3.5H19.6l-1 3.5c-3.7.8-6.4 3.1-6.4 6.6z"
            fill={bodyGrad}
          />
          {/* Sturdy shaft */}
          <path
            d="M20 45.4c2.4-4.2 3.5-9.3 3.2-14.2h17.6c-.3 4.9.8 10 3.2 14.2H20z"
            fill={bodyGrad}
          />
          {/* Upper collar */}
          <ellipse cx="32" cy="31.2" rx="10.4" ry="2.7" fill={bodyGrad} />
          {/* Domed crown head */}
          <path
            d="M22.2 29.8c-2.6-2.4-3.8-6.2-2.6-9.4 1.4-3.8 5.6-5.2 9.6-3.6 1 .4 1.9.9 2.8 1.5.9-.6 1.8-1.1 2.8-1.5 4-1.6 8.2-.2 9.6 3.6 1.2 3.2 0 7-2.6 9.4H22.2z"
            fill={headGrad}
          />
          {/* Center crown seam */}
          <path
            d="M32 18.2v11.6"
            stroke={grooveColor}
            strokeWidth="1"
            opacity="0.7"
            fill="none"
          />
          {/* Turned grooves */}
          <path d="M22.2 30.8h19.6" stroke={grooveColor} strokeWidth="1.2" fill="none" />
          <path d="M23.5 34h17" stroke={rimColor} strokeWidth="0.5" opacity="0.45" fill="none" />
          <path d="M19.6 45.4h24.8" stroke={grooveColor} strokeWidth="1.1" fill="none" />
          <path d="M15.4 52h33.2" stroke={grooveColor} strokeWidth="1" fill="none" />
          <path d="M17.2 51.1h29.6" stroke={rimColor} strokeWidth="0.45" opacity="0.45" fill="none" />
        </g>
      )}
    </svg>
  );
}

import { useId, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { UNO_COLOR_META, type UnoCardData, type UnoColor } from "./unoEngine";

interface UnoCardProps {
  card?: UnoCardData;
  faceDown?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
  /** Recolors Wild / Wild +4 border, corner tab, and center icon to the chosen color after play. */
  chosenColor?: UnoColor | null;
  dimmed?: boolean;
  selected?: boolean;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  onPointerDown?: (e: ReactPointerEvent<HTMLDivElement>) => void;
  disabled?: boolean;
}

interface SizeMetrics {
  box: string;
  radius: string;
  borderW: number;
  tabW: string;
  tabH: string;
  tabText: string;
  tabOffset: string;
  numText: string;
  underlineCls: string;
  cornerUnderlineCls: string;
  iconBox: string;
  miniIcon: string;
  wildCornerLeaf: string;
  wildCenterLeaf: string;
}

const SIZE_METRICS: Record<NonNullable<UnoCardProps["size"]>, SizeMetrics> = {
  xs: {
    box: "h-[52px] w-[36px]",
    radius: "rounded-[8px]",
    borderW: 2.5,
    tabW: "w-[17px]",
    tabH: "h-[17px]",
    tabText: "text-[8px]",
    tabOffset: "-translate-x-[1.5px] -translate-y-[1.5px]",
    numText: "text-[19px]",
    underlineCls: "mt-[1px] h-[2px] w-[10px]",
    cornerUnderlineCls: "mt-[0.5px] h-[1px] w-[5px]",
    iconBox: "h-5 w-5",
    miniIcon: "h-2.5 w-2.5",
    wildCornerLeaf: "h-2.5 w-2.5",
    wildCenterLeaf: "h-5 w-5",
  },
  sm: {
    box: "h-[82px] w-[57px]",
    radius: "rounded-[12px]",
    borderW: 4,
    tabW: "w-[29px]",
    tabH: "h-[28px]",
    tabText: "text-[12px]",
    tabOffset: "-translate-x-[3px] -translate-y-[3px]",
    numText: "text-[31px]",
    underlineCls: "mt-[2px] h-[3px] w-[16px]",
    cornerUnderlineCls: "mt-[1px] h-[1.5px] w-[7px]",
    iconBox: "h-9 w-9",
    miniIcon: "h-3.5 w-3.5",
    wildCornerLeaf: "h-[14px] w-[14px]",
    wildCenterLeaf: "h-9 w-9",
  },
  md: {
    box: "h-[106px] w-[74px]",
    radius: "rounded-[15px]",
    borderW: 5.5,
    tabW: "w-[36px]",
    tabH: "h-[35px]",
    tabText: "text-[15px]",
    tabOffset: "-translate-x-[3.5px] -translate-y-[3.5px]",
    numText: "text-[41px]",
    underlineCls: "mt-[2px] h-[4px] w-[22px]",
    cornerUnderlineCls: "mt-[1px] h-[2px] w-[9px]",
    iconBox: "h-[52px] w-[52px]",
    miniIcon: "h-[18px] w-[18px]",
    wildCornerLeaf: "h-[19px] w-[19px]",
    wildCenterLeaf: "h-[48px] w-[48px]",
  },
  lg: {
    box: "h-[126px] w-[88px]",
    radius: "rounded-[18px]",
    borderW: 6.5,
    tabW: "w-[42px]",
    tabH: "h-[41px]",
    tabText: "text-[17px]",
    tabOffset: "-translate-x-[4px] -translate-y-[4px]",
    numText: "text-[48px]",
    underlineCls: "mt-[3px] h-[4.5px] w-[26px]",
    cornerUnderlineCls: "mt-[1px] h-[2px] w-[10px]",
    iconBox: "h-[60px] w-[60px]",
    miniIcon: "h-[20px] w-[20px]",
    wildCornerLeaf: "h-[22px] w-[22px]",
    wildCenterLeaf: "h-[56px] w-[56px]",
  },
};

/** Exact diagonal-sliced 4-color Wild outer border from uploaded sheet BB145621. */
function WildFourColorBorder() {
  return (
    <svg
      viewBox="0 0 100 144"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      {/* Top-Left Red wedge */}
      <polygon points="0,0 58,0 44,24 0,68" fill="#FF1F38" />
      {/* Top-Right Yellow wedge */}
      <polygon points="58,0 100,0 100,82 78,94 44,24" fill="#FFCE14" />
      {/* Bottom-Left Green wedge */}
      <polygon points="0,68 44,120 34,144 0,144" fill="#2AC72B" />
      {/* Bottom-Right Blue wedge */}
      <polygon points="100,82 100,144 34,144 44,120 78,94" fill="#176BFF" />
    </svg>
  );
}

/** Exact bold white circle-slash Skip icon from all 4 uploaded color sheets. */
function SkipIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="21.5" stroke="#ffffff" strokeWidth="9" />
      <line
        x1="17"
        y1="47"
        x2="47"
        y2="17"
        stroke="#ffffff"
        strokeWidth="9"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Exact two separate interlocking curved Reverse arrows matching attachment 5779BC61. */
function ReverseWavyIcon({ className }: { className?: string }) {
  // Single curved arrow pointing top-right with rounded tail above-left of center;
  // duplicated and rotated 180deg around (32, 32) for identical bottom-left arrow with clean diagonal gap.
  const arrowPath =
    "M22.8 35.5 C19.9 33.5 19.8 25.3 23.5 18.5 C26.0 14.0 29.4 10.8 32.9 9.0 L29.8 5.6 C28.8 4.4 29.4 2.7 31.0 2.7 L43.4 2.9 C44.7 2.9 45.5 3.9 45.3 5.2 L44.3 18.5 C44.2 20.1 42.6 20.9 41.4 19.9 L38.8 17.5 C35.3 19.9 31.9 24.0 28.8 29.3 C26.3 33.7 24.5 36.8 22.8 35.5 Z";
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <g transform="translate(32 32) rotate(10) scale(0.92) translate(-32 -32)">
        <path d={arrowPath} fill="#ffffff" />
        <path d={arrowPath} fill="#ffffff" transform="rotate(180 32 32)" />
      </g>
    </svg>
  );
}

/** Exact two overlapping pure-white rounded cards matching uploaded sheets (+2). */
function DrawTwoIcon({
  className,
  gapColor,
}: {
  className?: string;
  gapColor: string;
}) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {/* Back-right peeking card */}
      <rect x="27" y="10" width="23" height="33" rx="6" fill="#ffffff" />
      {/* Front-left card separated by crisp gap stroke in card's inner fill color */}
      <rect
        x="12"
        y="20"
        width="25"
        height="36"
        rx="6.5"
        fill="#ffffff"
        stroke={gapColor}
        strokeWidth="3.5"
      />
    </svg>
  );
}

/** Exact 4-quadrant rounded leaf/lemon Wild icon from uploaded sheet BB145621. */
function WildLeafIcon({
  className,
  solidColor,
  outlined = false,
}: {
  className?: string;
  solidColor?: string | null;
  outlined?: boolean;
}) {
  const clipId = useId();
  const tl = solidColor || "#FF1F38";
  const tr = solidColor || "#FFCE14";
  const bl = solidColor || "#2AC72B";
  const br = solidColor || "#176BFF";

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <path d="M32 6 L48 6 C54 6 58 10 58 16 L58 32 C58 47 47 58 32 58 L16 58 C10 58 6 54 6 48 L6 32 C6 17 17 6 32 6 Z" />
        </clipPath>
      </defs>
      {outlined && (
        <path
          d="M32 3 L48 3 C55.7 3 61 8.3 61 16 L61 32 C61 48.6 48.6 61 32 61 L16 61 C8.3 61 3 55.7 3 48 L3 32 C3 15.4 15.4 3 32 3 Z"
          fill="#ffffff"
        />
      )}
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="32" height="32" fill={tl} />
        <rect x="32" y="0" width="32" height="32" fill={tr} />
        <rect x="0" y="32" width="32" height="32" fill={bl} />
        <rect x="32" y="32" width="32" height="32" fill={br} />
      </g>
    </svg>
  );
}

/** Exact 4 overlapping vertical rounded cards cluster (+4) from uploaded sheet BB145621. */
function WildDrawFourIcon({
  className,
  solidColor,
}: {
  className?: string;
  solidColor?: string | null;
}) {
  const cRed = solidColor || "#FF1F38";
  const cYellow = solidColor || "#FFCE14";
  const cBlue = solidColor || "#176BFF";
  const cGreen = solidColor || "#2AC72B";
  const gapStroke = "#22262C";

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {/* Back-top-left Yellow card */}
      <rect
        x="17"
        y="9"
        width="18"
        height="27"
        rx="4.5"
        fill={cYellow}
        stroke={gapStroke}
        strokeWidth="2.8"
      />
      {/* Back-right Blue card */}
      <rect
        x="37"
        y="17"
        width="18"
        height="27"
        rx="4.5"
        fill={cBlue}
        stroke={gapStroke}
        strokeWidth="2.8"
      />
      {/* Front-bottom-center Green card */}
      <rect
        x="26"
        y="28"
        width="18"
        height="27"
        rx="4.5"
        fill={cGreen}
        stroke={gapStroke}
        strokeWidth="2.8"
      />
      {/* Front-left Red card */}
      <rect
        x="9"
        y="21"
        width="18"
        height="27"
        rx="4.5"
        fill={cRed}
        stroke={gapStroke}
        strokeWidth="2.8"
      />
    </svg>
  );
}

/** Render a digit with crisp underline for 6 and 9 (matching all 4 uploaded color sheets). */
function DigitLabel({
  value,
  textCls,
  underlineCls,
}: {
  value: string;
  textCls: string;
  underlineCls: string;
}) {
  const needsUnderline = value === "6" || value === "9";
  return (
    <span className="flex flex-col items-center justify-center leading-none">
      <span
        className={`font-black leading-none tracking-tight text-white ${textCls}`}
        style={{ fontFamily: "'Nunito', 'SF Pro Rounded', ui-rounded, system-ui, sans-serif" }}
      >
        {value}
      </span>
      {needsUnderline && (
        <span className={`block rounded-full bg-white ${underlineCls}`} />
      )}
    </span>
  );
}

export function UnoCard({
  card,
  faceDown = false,
  size = "md",
  chosenColor = null,
  dimmed = false,
  selected = false,
  className = "",
  style,
  onClick,
  onPointerDown,
  disabled = false,
}: UnoCardProps) {
  const m = SIZE_METRICS[size];

  if (faceDown || !card) {
    const diamondPattern =
      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='22' viewBox='0 0 16 22'%3E%3Crect width='16' height='22' fill='%232A2F3A'/%3E%3Cpath d='M8 1 L15 11 L8 21 L1 11 Z' fill='%233D4454'/%3E%3C/svg%3E\")";
    return (
      <div
        onPointerDown={onPointerDown}
        style={{
          borderWidth: `${m.borderW}px`,
          borderColor: "#A6B0BD",
          backgroundImage: diamondPattern,
          backgroundRepeat: "repeat",
          backgroundSize: size === "xs" ? "9px 12px" : size === "sm" ? "13px 17px" : "15px 20px",
          backgroundPosition: "center",
          ...style,
        }}
        className={`relative shrink-0 overflow-hidden shadow-[0_6px_14px_rgba(0,0,0,0.5)] ${m.box} ${m.radius} ${className}`}
      />
    );
  }

  const isWild = card.color === "wild";
  const effectiveWildColor = isWild ? chosenColor ?? card.chosenColor ?? null : null;
  const solidPalette = !isWild
    ? UNO_COLOR_META[card.color as UnoColor]
    : effectiveWildColor
      ? UNO_COLOR_META[effectiveWildColor]
      : null;

  const isColoredWild = isWild && Boolean(effectiveWildColor);
  const innerBg = isWild ? "#22262C" : solidPalette!.inner;
  const tabBg = isWild
    ? isColoredWild
      ? solidPalette!.hex
      : "#FF1F38"
    : solidPalette!.hex;

  const outerBorderColor = isWild && !isColoredWild ? undefined : solidPalette!.hex;
  const innerRadiusStyle: CSSProperties = {
    inset: `${m.borderW}px`,
    borderRadius:
      size === "xs" ? "5.5px" : size === "sm" ? "8px" : size === "md" ? "10px" : "12px",
    backgroundColor: innerBg,
  };

  return (
    <div
      onPointerDown={onPointerDown}
      onClick={!disabled ? onClick : undefined}
      style={{
        backgroundColor: outerBorderColor || "#22262C",
        ...style,
      }}
      className={`relative flex shrink-0 select-none items-center justify-center overflow-hidden ${m.box} ${m.radius} ${
        selected
          ? "shadow-[0_20px_34px_rgba(0,0,0,0.68),0_0_0_2.5px_rgba(255,255,255,0.8)]"
          : "shadow-[0_6px_14px_rgba(0,0,0,0.5)]"
      } ${className}`}
    >
      {/* Uncolored Wild uses the exact diagonal-sliced 4-color outer border from sheet BB145621 */}
      {isWild && !isColoredWild && <WildFourColorBorder />}

      {/* Crisp dark inner face inset uniformly inside the bright border */}
      <div className="pointer-events-none absolute overflow-hidden" style={innerRadiusStyle}>
        {/* Top-left bright quarter-circle corner tab matching all 5 uploaded sheets */}
        {size !== "xs" && (
          <div
            className={`absolute left-0 top-0 z-10 flex items-center justify-center rounded-br-full ${m.tabW} ${m.tabH} ${m.tabOffset}`}
            style={{ backgroundColor: tabBg }}
          >
            <div className="flex items-center justify-center translate-x-[0.5px] translate-y-[0.5px]">
              {/^\d$/.test(card.value) && (
                <DigitLabel
                  value={card.value}
                  textCls={m.tabText}
                  underlineCls={m.cornerUnderlineCls}
                />
              )}
              {card.value === "draw2" && (
                <span className={`font-black leading-none text-white ${m.tabText}`}>+2</span>
              )}
              {card.value === "wild4" && (
                <span className={`font-black leading-none text-white ${m.tabText}`}>+4</span>
              )}
              {card.value === "skip" && <SkipIcon className={m.miniIcon} />}
              {card.value === "reverse" && <ReverseWavyIcon className={m.miniIcon} />}
              {card.value === "wild" && (
                <WildLeafIcon
                  className={m.wildCornerLeaf}
                  solidColor={effectiveWildColor ? UNO_COLOR_META[effectiveWildColor].hex : null}
                  outlined
                />
              )}
            </div>
          </div>
        )}

        {/* Center Symbol */}
        <div
          className={`flex h-full w-full items-center justify-center ${
            size !== "xs" ? "translate-y-[8px]" : ""
          }`}
        >
          {card.value === "skip" && <SkipIcon className={m.iconBox} />}
          {card.value === "reverse" && <ReverseWavyIcon className={m.iconBox} />}
          {card.value === "draw2" && <DrawTwoIcon className={m.iconBox} gapColor={innerBg} />}
          {card.value === "wild" && (
            <WildLeafIcon
              className={m.wildCenterLeaf}
              solidColor={effectiveWildColor ? UNO_COLOR_META[effectiveWildColor].hex : null}
            />
          )}
          {card.value === "wild4" && (
            <WildDrawFourIcon
              className={m.iconBox}
              solidColor={effectiveWildColor ? UNO_COLOR_META[effectiveWildColor].hex : null}
            />
          )}
          {/^\d$/.test(card.value) && (
            <DigitLabel
              value={card.value}
              textCls={m.numText}
              underlineCls={m.underlineCls}
            />
          )}
        </div>
      </div>

      {/* Crisp dark veil for unplayable cards */}
      {dimmed && <div className="pointer-events-none absolute inset-0 z-20 bg-[#0d141a]/56" />}
    </div>
  );
}

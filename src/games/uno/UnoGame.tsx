import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Flag, Volume2, VolumeX } from "lucide-react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useGameReward } from "../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../miniapp/PlayerAvatar";
import { PlayerBannerBg } from "../../miniapp/PlayerBannerBg";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";
import unoCarpetImg from "../../assets/images/uno_carpet.jpg";
import { UnoCard } from "./UnoCard";
import {
  UNO_COLOR_META,
  applyDrawAction,
  applyPassAfterDraw,
  applyPlayCard,
  chooseBotUnoMove,
  createUnoInitialState,
  isCardPlayable,
  sortUnoHand,
  topDiscardCard,
  type UnoCardData,
  type UnoColor,
  type UnoState,
} from "./unoEngine";

type Difficulty = "سهل" | "متوسط" | "صعب";

interface UnoGameProps {
  difficulty: Difficulty;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName?: string;
  botAvatar?: string | null;
  onExit: () => void;
}

interface SeatPlayer {
  seat: number;
  name: string;
  photoUrl: string | null;
  frameId: string | null;
  bannerUrl: string | null;
  isBot: boolean;
  isMe: boolean;
  isTeammate: boolean;
}

type SeatPos = "bottom" | "top" | "topLeft" | "topRight" | "left" | "right";

interface FlyingCard {
  id: number;
  faceDown: boolean;
  card?: UnoCardData;
  chosenColor?: UnoColor | null;
  from: "deck" | "discard" | SeatPos;
  to: "discard" | SeatPos;
  delayMs: number;
}

function playCardSlap(ctx: AudioContext | null, muted: boolean) {
  if (!ctx || muted) return;
  try {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(300, t);
    osc.frequency.exponentialRampToValueAtTime(92, t + 0.068);
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.08);
  } catch {}
}

function playDrawSound(ctx: AudioContext | null, muted: boolean) {
  if (!ctx || muted) return;
  try {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(660, t + 0.065);
    gain.gain.setValueAtTime(0.065, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.08);
  } catch {}
}

function playColorPickSound(ctx: AudioContext | null, muted: boolean) {
  if (!ctx || muted) return;
  try {
    [440, 587.33].forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  } catch {}
}

function playEndSound(ctx: AudioContext | null, muted: boolean, won: boolean) {
  if (!ctx || muted) return;
  try {
    const notes = won ? [392, 523.25, 659.25, 783.99] : [330, 277.18, 220];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.1;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  } catch {}
}


/** Deterministic alternating left/right angle for each discarded card so the stack fans out naturally like the video. */
function discardAngle(index: number, cardId: number): { rot: number; tx: number; ty: number } {
  const dir = index % 2 === 0 ? -1 : 1;
  const mag = 4 + (cardId % 7); // 4..10 deg
  const tx = ((cardId * 13) % 9) - 4; // -4..+4 px
  const ty = ((cardId * 7) % 7) - 3; // -3..+3 px
  return { rot: dir * mag, tx, ty };
}

function posToOffset(pos: FlyingCard["from"] | FlyingCard["to"]): { x: number; y: number } {
  switch (pos) {
    case "deck":
      return { x: 56, y: 0 };
    case "discard":
      return { x: -56, y: 0 };
    case "bottom":
      return { x: 0, y: 245 };
    case "top":
      return { x: 0, y: -265 };
    case "topLeft":
      return { x: -115, y: -215 };
    case "topRight":
      return { x: 115, y: -215 };
    case "left":
      return { x: -160, y: 0 };
    case "right":
      return { x: 160, y: 0 };
  }
}

/** Tiny mini-card count icon matching the video (yellow when waiting, teal when active). */
function MiniCardCountIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 18 18" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
      <rect
        x="2"
        y="3"
        width="9"
        height="13"
        rx="2"
        fill={active ? "#2ad5ba" : "#ffb70f"}
        opacity="0.65"
        transform="rotate(-8 6.5 9.5)"
      />
      <rect
        x="6.5"
        y="2"
        width="9"
        height="13"
        rx="2"
        fill={active ? "#2ad5ba" : "#ffb70f"}
      />
    </svg>
  );
}

/** Exact thick-black-framed Diamond 4-Color Picker matching the video: instant 4-wedge color flood before recoloring the card on the pile. */
function WildColorPicker({
  onSelect,
  onStartPick,
  onCancel,
  direction,
  pendingCard,
}: {
  onSelect: (c: UnoColor) => void;
  onStartPick?: (c: UnoColor) => void;
  onCancel: () => void;
  direction: 1 | -1;
  pendingCard: UnoCardData;
}) {
  const [pickedColor, setPickedColor] = useState<UnoColor | null>(null);
  const timerRef = useRef<number | null>(null);
  const openedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    openedAtRef.current = Date.now();
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const handlePick = (color: UnoColor) => {
    if (pickedColor !== null) return;
    setPickedColor(color);
    onStartPick?.(color);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      onSelect(color);
    }, 340);
  };

  const wedgeBg = (baseHex: string) =>
    pickedColor ? UNO_COLOR_META[pickedColor].hex : baseHex;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px]"
      onClick={() => {
        if (pickedColor === null && Date.now() - openedAtRef.current > 350) {
          onCancel();
        }
      }}
    >
      <div
        className="relative flex h-[310px] w-[310px] items-center justify-center"
        style={{ animation: "unoPickerPop 180ms cubic-bezier(0.22, 1, 0.36, 1) forwards" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle curved teal arrow peeking over the top of the diamond */}
        <svg
          viewBox="0 0 300 300"
          className={`pointer-events-none absolute -top-2 inset-x-0 h-[86px] w-full transition-transform duration-300 ${
            direction === -1 ? "-scale-x-100" : ""
          }`}
        >
          <defs>
            <linearGradient id="pickerArrowGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#2ad5ba" stopOpacity="0" />
              <stop offset="100%" stopColor="#2ad5ba" stopOpacity="1" />
            </linearGradient>
          </defs>
          <path
            d="M196 38 A100 68 0 0 0 112 34"
            fill="none"
            stroke="url(#pickerArrowGrad)"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <polygon points="99,38 119,24 117,45" fill="#2ad5ba" />
        </svg>

        {/* Played Wild / +4 card peeking cleanly behind the top-left of the diamond — recolors immediately on pick! */}
        <div className="pointer-events-none absolute left-[38px] top-[34px] z-0 -rotate-[12deg] opacity-95">
          <UnoCard card={pendingCard} chosenColor={pickedColor} size="md" />
        </div>

        {/* Thick black rounded diamond frame */}
        <div
          className={`relative z-10 rotate-45 rounded-[44px] bg-[#050608] p-[16px] shadow-[0_24px_64px_rgba(0,0,0,0.85)] transition-transform duration-200 ${
            pickedColor ? "scale-[1.06]" : "scale-100"
          }`}
        >
          <div className="grid h-[196px] w-[196px] grid-cols-2 grid-rows-2 gap-[14px]">
            {/* Top = Red (#FF1F38) */}
            <button
              type="button"
              aria-label="أحمر"
              disabled={pickedColor !== null}
              onClick={() => handlePick("red")}
              style={{ backgroundColor: wedgeBg("#FF1F38") }}
              className="cursor-pointer rounded-[26px] transition-[background-color,transform] duration-150 hover:scale-[1.06] active:scale-95 disabled:cursor-default"
            />
            {/* Right = Yellow (#FFCE14) */}
            <button
              type="button"
              aria-label="أصفر"
              disabled={pickedColor !== null}
              onClick={() => handlePick("yellow")}
              style={{ backgroundColor: wedgeBg("#FFCE14") }}
              className="cursor-pointer rounded-[26px] transition-[background-color,transform] duration-150 hover:scale-[1.06] active:scale-95 disabled:cursor-default"
            />
            {/* Left = Green (#2AC72B) */}
            <button
              type="button"
              aria-label="أخضر"
              disabled={pickedColor !== null}
              onClick={() => handlePick("green")}
              style={{ backgroundColor: wedgeBg("#2AC72B") }}
              className="cursor-pointer rounded-[26px] transition-[background-color,transform] duration-150 hover:scale-[1.06] active:scale-95 disabled:cursor-default"
            />
            {/* Bottom = Blue (#176BFF) */}
            <button
              type="button"
              aria-label="أزرق"
              disabled={pickedColor !== null}
              onClick={() => handlePick("blue")}
              style={{ backgroundColor: wedgeBg("#176BFF") }}
              className="cursor-pointer rounded-[26px] transition-[background-color,transform] duration-150 hover:scale-[1.06] active:scale-95 disabled:cursor-default"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Flying animated card element (draw from deck / play onto discard). */
function FlyingCardActor({ fly }: { fly: FlyingCard }) {
  const from = posToOffset(fly.from);
  const to = posToOffset(fly.to);
  const [launched, setLaunched] = useState(false);

  useEffect(() => {
    const startTimer = window.setTimeout(() => {
      setLaunched(true);
    }, Math.max(16, fly.delayMs));
    return () => window.clearTimeout(startTimer);
  }, [fly.delayMs]);

  return (
    <div
      className="pointer-events-none absolute left-1/2 top-1/2 z-40"
      style={{
        transform: launched
          ? `translate(calc(-50% + ${to.x}px), calc(-50% + ${to.y}px)) rotate(${fly.to === "discard" ? (fly.id % 2 === 0 ? -6 : 6) : 0}deg) scale(${fly.to === "discard" ? 1 : 0.72})`
          : `translate(calc(-50% + ${from.x}px), calc(-50% + ${from.y}px)) rotate(0deg) scale(${fly.from === "deck" ? 0.92 : 0.85})`,
        opacity: launched ? (fly.to === "discard" ? 1 : 0.92) : 0.98,
        transition: "transform 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 340ms ease",
      }}
    >
      <UnoCard
        card={fly.card}
        faceDown={fly.faceDown}
        chosenColor={fly.chosenColor}
        size="md"
      />
    </div>
  );
}

/** Top / Side opponent seat with Connect 4-style banner cards & face-up teammate cards in 2vs2. */
function OpponentSeatView({
  player,
  cardCount,
  isActive,
  skipped,
  orientation,
  timeLeft,
  hand,
  gameState,
  arenaWidth = 360,
}: {
  player: SeatPlayer;
  cardCount: number;
  isActive: boolean;
  skipped: boolean;
  orientation: "top" | "left" | "right";
  timeLeft?: number;
  hand?: UnoCardData[];
  gameState?: UnoState;
  arenaWidth?: number;
}) {
  const showTeammateCards =
    orientation === "top" &&
    player.isTeammate &&
    Boolean(gameState?.isTeams) &&
    Array.isArray(hand) &&
    hand.length > 0;

  const sortedTeammateHand = useMemo(
    () => (showTeammateCards && hand ? sortUnoHand(hand) : []),
    [showTeammateCards, hand]
  );

  const showMiniCount = Math.min(orientation === "top" ? 7 : 5, Math.max(0, cardCount));

  if (orientation === "top") {
    const overlap = showMiniCount > 5 ? -22 : -14;
    const teamUseTwoRows = sortedTeammateHand.length > 9;
    const teamRows = teamUseTwoRows
      ? [
          sortedTeammateHand.slice(0, Math.ceil(sortedTeammateHand.length / 2)),
          sortedTeammateHand.slice(Math.ceil(sortedTeammateHand.length / 2)),
        ]
      : [sortedTeammateHand];
    const teamCardW = 44;
    const computeTeamMargin = (rowLen: number) => {
      if (rowLen <= 1) return 0;
      const availableW = Math.max(220, arenaWidth - 36);
      const maxSpread = availableW - teamCardW;
      const idealStep = 30;
      const actualStep = Math.min(idealStep, Math.floor(maxSpread / (rowLen - 1)));
      return actualStep - teamCardW;
    };

    const cardBorderClass = isActive
      ? "border-[#2ad5ba]/90 shadow-[0_0_20px_rgba(42,213,186,0.45)]"
      : player.isTeammate
        ? "border-emerald-400/65 shadow-[0_0_14px_rgba(52,211,153,0.22)]"
        : player.bannerUrl
          ? "border-[#d7ab71]/55"
          : "border-white/20";

    return (
      <div className="relative flex flex-col items-center">
        {showTeammateCards ? (
          <div className="pointer-events-none flex flex-col items-center pt-1.5">
            {teamRows.map((rowCards, rowIdx) => {
              const rowMargin = computeTeamMargin(rowCards.length);
              return (
                <div
                  key={rowIdx}
                  className={`relative flex items-center justify-center ${
                    rowIdx === 1 ? "-mt-[32px]" : ""
                  }`}
                  style={{ zIndex: rowIdx === 0 ? 10 : 12 }}
                >
                  {rowCards.map((card, idx) => {
                    const playable =
                      isActive && gameState ? isCardPlayable(card, gameState) : false;
                    return (
                      <div
                        key={card.id}
                        style={{
                          marginLeft: idx === 0 ? 0 : `${rowMargin}px`,
                          zIndex: idx + 1,
                        }}
                        className={`transition-transform duration-200 ${
                          isActive && playable ? "translate-y-0.5" : ""
                        }`}
                      >
                        <UnoCard
                          card={card}
                          size="sm"
                          dimmed={isActive ? !playable : false}
                          selected={isActive && playable}
                          className="!h-[54px] !w-[38px] !rounded-[9px]"
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="pointer-events-none flex items-end justify-center pt-1">
            {Array.from({ length: showMiniCount }).map((_, idx, arr) => {
              const offset = idx - (arr.length - 1) / 2;
              return (
                <div
                  key={idx}
                  style={{
                    marginLeft: idx === 0 ? 0 : `${overlap}px`,
                    transform: `rotate(${offset * 4}deg) translateY(${Math.abs(offset) * 1.5}px)`,
                    zIndex: idx,
                  }}
                >
                  <UnoCard
                    faceDown
                    size="sm"
                    className="!h-[50px] !w-[36px] !rounded-[8px] shadow-[0_6px_14px_rgba(0,0,0,0.6)]"
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* Connect 4-style unified player card with full banner & avatar frame */}
        <div
          className={`relative z-20 flex min-w-0 items-center gap-2 overflow-hidden rounded-2xl border px-2.5 py-1 shadow-md transition-all duration-200 ${
            showTeammateCards ? "mt-1" : "-mt-3"
          } ${player.bannerUrl ? "" : "bg-[#1a0909]/80 backdrop-blur-sm"} ${cardBorderClass}`}
        >
          <PlayerBannerBg
            src={player.bannerUrl}
            className="opacity-100"
            overlayClassName="bg-[#1a0f08]/55"
          />

          <div className="relative z-10 shrink-0">
            <PlayerAvatar
              name={player.name}
              photoUrl={player.photoUrl}
              frameId={player.frameId}
              isBot={player.isBot}
              size="sm"
              className="ring-2 ring-white/80 shadow-md"
            />
            {skipped && (
              <span className="absolute inset-0 z-20 flex items-center justify-center rounded-full bg-[#FF1F38]/92 text-white shadow-lg animate-bounce">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
                  <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="3" />
                  <line x1="6.5" y1="17.5" x2="17.5" y2="6.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </span>
            )}
            {cardCount === 1 && (
              <span className="absolute -right-2 -top-1 z-20 rounded-full bg-[#FF1F38] px-1.5 text-[8px] font-black text-white shadow">
                UNO
              </span>
            )}
          </div>

          <div className="relative z-10 flex min-w-0 flex-col items-start leading-tight">
            <div className="flex max-w-[160px] items-center gap-1.5">
              <span className="truncate text-[13px] font-extrabold text-[#fff4e3] drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
                {player.name}
              </span>
              {player.isTeammate && (
                <span className="shrink-0 rounded bg-emerald-500/40 px-1.5 py-[1px] text-[9px] font-black text-emerald-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                  شريكك
                </span>
              )}
            </div>
            <div className="mt-0.5 flex items-center gap-1 text-[12px] font-black tabular-nums">
              <span
                className={
                  isActive
                    ? "text-[#2ad5ba] drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
                    : "text-[#ffe3a3] drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
                }
              >
                {cardCount}
              </span>
              <MiniCardCountIcon active={isActive} />
              {isActive && typeof timeLeft === "number" && (
                <span className="ms-1 text-[11px] font-extrabold text-[#9beee0] drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                  {timeLeft}s
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Left / Right / Corner seats (3p & 4p) — unified Connect 4-style banner card
  const sideBorderClass = isActive
    ? "border-[#2ad5ba]/90 shadow-[0_0_16px_rgba(42,213,186,0.45)]"
    : player.bannerUrl
      ? "border-[#d7ab71]/55"
      : "border-white/20";

  return (
    <div className="flex flex-col items-center gap-1">
      <div
        className={`relative flex max-w-[92px] min-w-[74px] flex-col items-center gap-1 overflow-hidden rounded-2xl border px-2 py-1.5 shadow-md transition-all duration-200 ${
          player.bannerUrl ? "" : "bg-[#1a0909]/80 backdrop-blur-sm"
        } ${sideBorderClass}`}
      >
        <PlayerBannerBg
          src={player.bannerUrl}
          className="opacity-100"
          overlayClassName="bg-[#1a0f08]/55"
        />

        <div className="relative z-10 shrink-0">
          <PlayerAvatar
            name={player.name}
            photoUrl={player.photoUrl}
            frameId={player.frameId}
            isBot={player.isBot}
            size="xs"
            className="ring-2 ring-white/80 shadow-md"
          />
          {skipped && (
            <span className="absolute inset-0 z-20 flex items-center justify-center rounded-full bg-[#FF1F38]/92 text-white shadow">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
                <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="3" />
                <line x1="6.5" y1="17.5" x2="17.5" y2="6.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </span>
          )}
        </div>

        <span className="relative z-10 block max-w-[76px] truncate text-[10px] font-extrabold text-[#fff4e3] drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
          {player.name}
        </span>

        <div className="relative z-10 flex items-center gap-1 text-[11px] font-black tabular-nums">
          <span
            className={
              isActive
                ? "text-[#2ad5ba] drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
                : "text-[#ffe3a3] drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
            }
          >
            {cardCount}
          </span>
          <MiniCardCountIcon active={isActive} />
          {isActive && typeof timeLeft === "number" && (
            <span className="text-[10px] font-extrabold text-[#9beee0] drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
              {timeLeft}s
            </span>
          )}
        </div>
      </div>

      {cardCount > 0 && (
        <div className="relative flex h-[32px] items-center justify-center">
          {Array.from({ length: Math.min(4, cardCount) }).map((_, idx, arr) => {
            const offset = idx - (arr.length - 1) / 2;
            return (
              <div
                key={idx}
                className="absolute"
                style={{
                  transform: `translateX(${offset * 8}px) rotate(${offset * 9}deg)`,
                  zIndex: idx,
                }}
              >
                <UnoCard faceDown size="xs" className="!h-[34px] !w-[24px] !border-[1.5px]" />
              </div>
            );
          })}
          {cardCount === 1 && (
            <span className="absolute -bottom-1 z-20 rounded-full bg-[#FF1F38] px-1 text-[8px] font-black text-white">
              UNO
            </span>
          )}
        </div>
      )}
    </div>
  );
}

const TURN_SECONDS = 25;

export function UnoGame({
  difficulty,
  playerName,
  playerAvatar = null,
  playerFrameId = null,
  botName = "𝒍𝒐𝒌𝒊",
  botAvatar = null,
  onExit,
}: UnoGameProps) {
  const { customBanner } = useGameReward();
  const online = useOnlineMatch();
  const isOnline = online.isOnline;

  const activeOnlineSeats = useMemo(() => {
    if (!isOnline) return [];
    return online.players
      .map((p, idx) => (p ? { meta: p, rawSlot: idx } : null))
      .filter((x): x is { meta: NonNullable<typeof x>["meta"]; rawSlot: number } => Boolean(x));
  }, [isOnline, online.players]);

  const playerCount = isOnline
    ? Math.max(2, Math.min(4, activeOnlineSeats.length || 2))
    : 2;

  const mySeat = useMemo(() => {
    if (!isOnline) return 0;
    const found = activeOnlineSeats.findIndex((s) => s.rawSlot === online.myIndex);
    return found >= 0 ? found : 0;
  }, [isOnline, activeOnlineSeats, online.myIndex]);

  const seatPlayers: SeatPlayer[] = useMemo(() => {
    if (isOnline) {
      return activeOnlineSeats.map((s, seatIdx) => ({
        seat: seatIdx,
        name: s.meta.name,
        photoUrl: s.meta.photoUrl,
        frameId: s.meta.frameId,
        bannerUrl: s.meta.bannerUrl || null,
        isBot: false,
        isMe: seatIdx === mySeat && !online.isSpectator,
        isTeammate:
          playerCount === 4 && !online.isSpectator && seatIdx !== mySeat && seatIdx % 2 === mySeat % 2,
      }));
    }
    return [
      {
        seat: 0,
        name: playerName || "انت",
        photoUrl: playerAvatar,
        frameId: playerFrameId,
        bannerUrl: customBanner ?? null,
        isBot: false,
        isMe: true,
        isTeammate: false,
      },
      {
        seat: 1,
        name: botName,
        photoUrl: botAvatar,
        frameId: null,
        bannerUrl: null,
        isBot: true,
        isMe: false,
        isTeammate: false,
      },
    ];
  }, [
    isOnline,
    activeOnlineSeats,
    mySeat,
    online.isSpectator,
    playerCount,
    playerName,
    playerAvatar,
    playerFrameId,
    botName,
    botAvatar,
    customBanner,
  ]);

  const [state, setState] = useState<UnoState>(() =>
    createUnoInitialState(playerCount, isOnline ? online.seed : Math.floor(Math.random() * 1e9), 0)
  );
  const [wildPendingCard, setWildPendingCard] = useState<UnoCardData | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<number | null>(null);
  const [dragState, setDragState] = useState<{
    cardId: number;
    pointerId: number;
    startX: number;
    startY: number;
    dx: number;
    dy: number;
    moved: boolean;
  } | null>(null);
  const [flyingCards, setFlyingCards] = useState<FlyingCard[]>([]);
  const [skippedBannerSeat, setSkippedBannerSeat] = useState<number | null>(null);
  const [wildPulse, setWildPulse] = useState<{ color: UnoColor; key: number } | null>(null);
  const [timeLeft, setTimeLeft] = useState(TURN_SECONDS);
  const [muted, setMuted] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [forcedLoss, setForcedLoss] = useState(false);
  const [forcedLossReason, setForcedLossReason] = useState("");
  const [lastBanner, setLastBanner] = useState<string>("");
  const [arenaWidth, setArenaWidth] = useState<number>(() =>
    typeof window !== "undefined" ? Math.min(window.innerWidth, 480) : 390
  );

  const audioRef = useRef<AudioContext | null>(null);
  const moveCounterRef = useRef(0);
  const botTimerRef = useRef<number | null>(null);
  const flySeqRef = useRef(0);
  const lastProcessedSeqRef = useRef<number>(0);

  // Track viewport width for crisp dynamic overlap calculation (zero off-screen cards!).
  useEffect(() => {
    const updateWidth = () => setArenaWidth(Math.min(window.innerWidth, 480));
    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, []);

  const ensureAudio = useCallback(() => {
    if (!audioRef.current && typeof window !== "undefined") {
      try {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AC) audioRef.current = new AC();
      } catch {}
    }
    if (audioRef.current?.state === "suspended") {
      audioRef.current.resume().catch(() => {});
    }
    return audioRef.current;
  }, []);

  // Map seat index to visual screen position for flying animations & skip badges.
  const seatToPos = useCallback(
    (seat: number): SeatPos => {
      const count = seatPlayers.length || 2;
      const rel = (seat - mySeat + count) % count;
      if (rel === 0) return "bottom";
      if (count === 2) return "top";
      if (count === 3) return rel === 1 ? "topRight" : "topLeft";
      if (rel === 1) return "left";
      if (rel === 2) return "top";
      return "right";
    },
    [seatPlayers.length, mySeat]
  );

  const spawnFly = useCallback(
    (item: Omit<FlyingCard, "id">) => {
      flySeqRef.current += 1;
      const id = flySeqRef.current;
      const entry: FlyingCard = { ...item, id };
      setFlyingCards((prev) => [...prev.slice(-10), entry]);
      window.setTimeout(() => {
        setFlyingCards((prev) => prev.filter((f) => f.id !== id));
      }, 420 + item.delayMs);
    },
    []
  );

  // Trigger visual animations whenever state.actionSeq advances (works for BOTH offline bots & online peers!).
  useEffect(() => {
    const seq = state.actionSeq || 0;
    if (seq <= lastProcessedSeqRef.current) return;
    lastProcessedSeqRef.current = seq;

    if (state.lastPlayedBy !== null && state.lastPlayedBy !== undefined) {
      const top = topDiscardCard(state);
      const fromPos = seatToPos(state.lastPlayedBy);
      spawnFly({
        faceDown: false,
        card: top,
        chosenColor: top.color === "wild" ? state.activeColor : null,
        from: fromPos,
        to: "discard",
        delayMs: 0,
      });
      if (top.color === "wild") {
        const chosen = top.chosenColor || state.activeColor;
        setWildPulse({ color: chosen, key: seq });
        window.setTimeout(() => {
          setWildPulse((curr) => (curr && curr.key === seq ? null : curr));
        }, 720);
      }
    }

    if (state.skippedSeat !== null && state.skippedSeat !== undefined) {
      const target = state.skippedSeat;
      setSkippedBannerSeat(target);
      window.setTimeout(() => {
        setSkippedBannerSeat((curr) => (curr === target ? null : curr));
      }, 1350);
    }

    if (
      state.lastDrawSeat !== null &&
      state.lastDrawSeat !== undefined &&
      (state.lastDrawCount || 0) > 0
    ) {
      const targetPos = seatToPos(state.lastDrawSeat);
      const drawAnimCount = Math.min(4, state.lastDrawCount || 1);
      for (let i = 0; i < drawAnimCount; i += 1) {
        spawnFly({
          faceDown: true,
          from: "deck",
          to: targetPos,
          delayMs: i * 110,
        });
      }
    }
  }, [state, seatToPos, spawnFly]);

  // Re-deal deterministically when online seed or player count initializes.
  const initKeyRef = useRef<string>("");
  useEffect(() => {
    if (!isOnline) return;
    const key = `${online.seed}_${playerCount}_${online.turnIndex}`;
    if (initKeyRef.current === key) return;
    if (initKeyRef.current === "" && activeOnlineSeats.length >= 2) {
      initKeyRef.current = key;
      lastProcessedSeqRef.current = 0;
      setState(createUnoInitialState(playerCount, online.seed, 0));
      setWildPendingCard(null);
      setSelectedCardId(null);
      setForcedLoss(false);
      setForcedLossReason("");
      setTimeLeft(TURN_SECONDS);
    }
  }, [isOnline, online.seed, online.turnIndex, playerCount, activeOnlineSeats.length]);

  const showQuickBanner = useCallback((txt: string) => {
    if (!txt) return;
    setLastBanner(txt);
    window.setTimeout(() => {
      setLastBanner((curr) => (curr === txt ? "" : curr));
    }, 2000);
  }, []);

  const resetMatch = useCallback(
    (newSeed?: number, starter = 0, count = playerCount) => {
      if (botTimerRef.current !== null) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
      const nextSeed = newSeed ?? Math.floor(Math.random() * 1e9);
      lastProcessedSeqRef.current = 0;
      setState(createUnoInitialState(count, nextSeed, starter));
      setWildPendingCard(null);
      setSelectedCardId(null);
      setDragState(null);
      setFlyingCards([]);
      setSkippedBannerSeat(null);
      setForcedLoss(false);
      setForcedLossReason("");
      setConfirmSurrender(false);
      setTimeLeft(TURN_SECONDS);
      setLastBanner("");
    },
    [playerCount]
  );

  // Sync online events & rematch.
  useEffect(() => {
    if (!isOnline) return;
    return online.subscribe((pkt) => {
      if (pkt.type === "rematch_start") {
        const starterSeat = Math.max(
          0,
          activeOnlineSeats.findIndex((s) => s.rawSlot === pkt.turn)
        );
        initKeyRef.current = `${pkt.seed}_${playerCount}_${pkt.turn}`;
        resetMatch(pkt.seed, starterSeat, playerCount);
        return;
      }
      if (pkt.type === "event") {
        const ev = pkt.event;
        if (ev.kind === "uno_play") {
          const p = ev.payload as {
            seat: number;
            cardId: number;
            chosenColor?: UnoColor;
            nextState?: UnoState;
          } | null;
          if (!p) return;
          if (p.nextState) {
            setState(p.nextState);
            if (p.nextState.lastActionText) showQuickBanner(p.nextState.lastActionText);
          } else {
            setState((prev) =>
              applyPlayCard(prev, p.seat, p.cardId, p.chosenColor, seatPlayers[p.seat]?.name)
            );
          }
          if (!pkt.isReplay) playCardSlap(ensureAudio(), muted);
          setTimeLeft(TURN_SECONDS);
          return;
        }
        if (ev.kind === "uno_draw") {
          const p = ev.payload as { seat: number; seedHint: number; nextState?: UnoState } | null;
          if (!p) return;
          if (p.nextState) {
            setState(p.nextState);
            if (!pkt.isReplay && p.nextState.lastActionText) showQuickBanner(p.nextState.lastActionText);
          } else {
            setState((prev) => applyDrawAction(prev, p.seat, p.seedHint));
          }
          if (!pkt.isReplay) playDrawSound(ensureAudio(), muted);
          setTimeLeft(TURN_SECONDS);
          return;
        }
        if (ev.kind === "uno_pass") {
          const p = ev.payload as { seat: number; nextState?: UnoState } | null;
          if (!p) return;
          if (p.nextState) {
            setState(p.nextState);
          } else {
            setState((prev) => applyPassAfterDraw(prev, p.seat));
          }
          setTimeLeft(TURN_SECONDS);
        }
      }
    });
  }, [
    isOnline,
    online,
    activeOnlineSeats,
    playerCount,
    resetMatch,
    seatPlayers,
    showQuickBanner,
    ensureAudio,
    muted,
  ]);

  // Handle opponent forfeit in online mode
  useEffect(() => {
    if (!isOnline || online.status !== "finished" || state.winnerSeat !== null || forcedLoss) return;
    if (online.winReason === "forfeit") {
      const iWon = online.winnerSlot === online.myIndex;
      setForcedLoss(true);
      setForcedLossReason(iWon ? "انسحب خصمك!" : "اخترت الاستسلام");
      playEndSound(ensureAudio(), muted, iWon);
    }
  }, [
    isOnline,
    online.status,
    online.winReason,
    online.winnerSlot,
    online.myIndex,
    state.winnerSeat,
    forcedLoss,
    ensureAudio,
    muted,
  ]);

  const isGameActive = isOnline ? online.status === "playing" : true;
  const isOver = state.winnerSeat !== null || forcedLoss;
  const isMyTurn = !isOver && isGameActive && !online.isSpectator && state.turn === mySeat;

  // Clear selection whenever turn leaves us.
  useEffect(() => {
    if (!isMyTurn) {
      setSelectedCardId(null);
      setDragState(null);
    }
  }, [isMyTurn]);

  const commitPlayCard = useCallback(
    (card: UnoCardData, chosenColor?: UnoColor) => {
      if (!isMyTurn) return;
      ensureAudio();
      moveCounterRef.current += 1;
      const next = applyPlayCard(state, mySeat, card.id, chosenColor, seatPlayers[mySeat]?.name);
      if (next === state) return;
      setState(next);
      setWildPendingCard(null);
      setSelectedCardId(null);
      setDragState(null);
      setTimeLeft(TURN_SECONDS);
      if (next.lastActionText) showQuickBanner(next.lastActionText);
      // Wild color confirmation sound plays immediately on picker tap; slap sound plays when card lands.
      playCardSlap(audioRef.current, muted);
      if (isOnline) {
        const nextRawSlot = activeOnlineSeats[next.turn]?.rawSlot ?? 0;
        online.sendMove(
          "uno_play",
          { seat: mySeat, cardId: card.id, chosenColor, nextState: next },
          { nextTurn: nextRawSlot }
        );
        if (next.winnerSeat !== null) {
          const winnerRawSlot = activeOnlineSeats[next.winnerSeat]?.rawSlot ?? online.myIndex;
          online.sendFinish(
            winnerRawSlot,
            next.isTeams ? `فاز الفريق ${next.winnerTeam === 0 ? 1 : 2}!` : "أفرغ أوراقه بالكامل!"
          );
        }
      }
      if (next.winnerSeat !== null) {
        const iWon = next.isTeams
          ? next.winnerTeam === mySeat % 2
          : next.winnerSeat === mySeat;
        playEndSound(audioRef.current, muted, iWon);
      }
    },
    [
      isMyTurn,
      ensureAudio,
      state,
      mySeat,
      seatPlayers,
      showQuickBanner,
      muted,
      isOnline,
      activeOnlineSeats,
      online,
    ]
  );

  const attemptPlayCard = useCallback(
    (card: UnoCardData) => {
      if (!isMyTurn || !isCardPlayable(card, state)) return;
      if (card.color === "wild") {
        setSelectedCardId(null);
        setWildPendingCard(card);
        return;
      }
      commitPlayCard(card);
    },
    [isMyTurn, state, commitPlayCard]
  );

  // Pointer-based drag + double-tap handler matching the uploaded video identically!
  const handleCardPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>, card: UnoCardData) => {
      if (!isMyTurn || !isCardPlayable(card, state)) {
        setSelectedCardId(null);
        return;
      }
      e.stopPropagation();
      ensureAudio();
      setDragState({
        cardId: card.id,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        dx: 0,
        dy: 0,
        moved: false,
      });
    },
    [isMyTurn, state, ensureAudio]
  );

  useEffect(() => {
    if (!dragState) return;
    const myHandRaw = state.hands[mySeat] || [];

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== dragState.pointerId) return;
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      const moved = dragState.moved || Math.hypot(dx, dy) > 14;
      setDragState((prev) => (prev ? { ...prev, dx, dy, moved } : null));
    };

    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== dragState.pointerId) return;
      const card = myHandRaw.find((c) => c.id === dragState.cardId);
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      const dist = Math.hypot(dx, dy);
      const isAlreadySelected = selectedCardId === card?.id;
      const wasDragged = dragState.moved || dist > 14;
      setDragState(null);

      if (!card) return;

      if (wasDragged) {
        // Released upward enough toward center discard pile -> play immediately!
        if (dy < -52 || (isAlreadySelected && dist < 30)) {
          attemptPlayCard(card);
        } else {
          // Released back near hand -> keep it selected & popped up for easy 2nd tap.
          setSelectedCardId(card.id);
        }
        return;
      }

      // Clean tap: 1st tap selects & pops card up, 2nd tap on the same card plays it!
      if (isAlreadySelected) {
        attemptPlayCard(card);
      } else {
        setSelectedCardId(card.id);
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [dragState, state.hands, mySeat, selectedCardId, attemptPlayCard]);

  const handleDrawClick = useCallback(() => {
    if (!isMyTurn) return;
    ensureAudio();
    moveCounterRef.current += 1;
    setSelectedCardId(null);
    const seedHint = (isOnline ? online.seed : 777) + moveCounterRef.current * 97;
    const next = applyDrawAction(state, mySeat, seedHint);
    setState(next);
    setTimeLeft(TURN_SECONDS);
    if (next.lastActionText) showQuickBanner(next.lastActionText);
    playDrawSound(audioRef.current, muted);
    if (isOnline) {
      const nextRawSlot = activeOnlineSeats[next.turn]?.rawSlot ?? 0;
      online.sendMove(
        "uno_draw",
        { seat: mySeat, seedHint, nextState: next },
        { nextTurn: nextRawSlot }
      );
    }
  }, [
    isMyTurn,
    ensureAudio,
    isOnline,
    online,
    state,
    mySeat,
    showQuickBanner,
    muted,
    activeOnlineSeats,
  ]);

  const handlePassClick = useCallback(() => {
    if (!isMyTurn || state.drawnPlayableCardId === null) return;
    setSelectedCardId(null);
    const next = applyPassAfterDraw(state, mySeat);
    setState(next);
    setTimeLeft(TURN_SECONDS);
    if (isOnline) {
      const nextRawSlot = activeOnlineSeats[next.turn]?.rawSlot ?? 0;
      online.sendMove("uno_pass", { seat: mySeat, nextState: next }, { nextTurn: nextRawSlot });
    }
  }, [isMyTurn, state, mySeat, isOnline, activeOnlineSeats, online]);

  // Offline Bot Turn Automation — comfortable readable pacing so player sees every move clearly!
  useEffect(() => {
    if (isOnline || isOver) return;
    if (state.turn === 0) return;
    const actingSeat = state.turn;
    const delay = state.drawnPlayableCardId !== null ? 1250 : 1700 + Math.floor(Math.random() * 280);
    botTimerRef.current = window.setTimeout(() => {
      botTimerRef.current = null;
      const move = chooseBotUnoMove(state, actingSeat, difficulty);
      if (move.type === "play") {
        const next = applyPlayCard(
          state,
          actingSeat,
          move.cardId,
          move.chosenColor,
          seatPlayers[actingSeat]?.name
        );
        setState(next);
        setTimeLeft(TURN_SECONDS);
        if (next.lastActionText) showQuickBanner(next.lastActionText);
        if (move.chosenColor) playColorPickSound(audioRef.current, muted);
        else playCardSlap(audioRef.current, muted);
        if (next.winnerSeat !== null) {
          const iWon = next.isTeams ? next.winnerTeam === 0 : next.winnerSeat === 0;
          playEndSound(audioRef.current, muted, iWon);
        }
      } else if (move.type === "draw") {
        moveCounterRef.current += 1;
        const next = applyDrawAction(state, actingSeat, 500 + moveCounterRef.current * 43);
        setState(next);
        setTimeLeft(TURN_SECONDS);
        if (next.lastActionText) showQuickBanner(next.lastActionText);
        playDrawSound(audioRef.current, muted);
      } else {
        const next = applyPassAfterDraw(state, actingSeat);
        setState(next);
        setTimeLeft(TURN_SECONDS);
      }
    }, delay);
    return () => {
      if (botTimerRef.current !== null) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
    };
  }, [
    isOnline,
    isOver,
    state,
    difficulty,
    seatPlayers,
    showQuickBanner,
    muted,
  ]);

  // Turn countdown timer (auto-draw on 0s for active local player)
  useEffect(() => {
    if (!isGameActive || isOver || confirmSurrender) return;
    if (timeLeft <= 0) {
      if (isMyTurn) {
        if (state.drawnPlayableCardId !== null) handlePassClick();
        else handleDrawClick();
      }
      return;
    }
    const id = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [
    isGameActive,
    isOver,
    confirmSurrender,
    timeLeft,
    isMyTurn,
    state.drawnPlayableCardId,
    handlePassClick,
    handleDrawClick,
  ]);

  const handleConfirmSurrender = () => {
    setConfirmSurrender(false);
    setForcedLoss(true);
    setForcedLossReason("اخترت الاستسلام");
    playEndSound(ensureAudio(), muted, false);
    if (isOnline) {
      online.forfeit();
    }
  };

  // Relative seat mapping so EVERY player sees themselves at the bottom!
  const relOpponents = useMemo(() => {
    const res: {
      top: SeatPlayer | null;
      topLeft: SeatPlayer | null;
      topRight: SeatPlayer | null;
      left: SeatPlayer | null;
      right: SeatPlayer | null;
    } = {
      top: null,
      topLeft: null,
      topRight: null,
      left: null,
      right: null,
    };
    const count = seatPlayers.length;
    for (let i = 0; i < count; i += 1) {
      const rel = (i - mySeat + count) % count;
      if (rel === 0) continue;
      if (count === 2) {
        res.top = seatPlayers[i];
      } else if (count === 3) {
        if (rel === 1) res.topRight = seatPlayers[i];
        else res.topLeft = seatPlayers[i];
      } else {
        // 4 players (2v2): teammate ALWAYS at top (rel === 2), opponents at left & right!
        if (rel === 1) res.left = seatPlayers[i];
        else if (rel === 2) res.top = seatPlayers[i];
        else res.right = seatPlayers[i];
      }
    }
    return res;
  }, [seatPlayers, mySeat]);

  // Sorted player hand grouped by color (Red -> Blue -> Green -> Yellow -> Wild) like video
  const myHand = useMemo(() => sortUnoHand(state.hands[mySeat] || []), [state.hands, mySeat]);
  const topCard = topDiscardCard(state);
  const colorMeta = UNO_COLOR_META[state.activeColor];
  const canPlayAny = isMyTurn && myHand.some((c) => isCardPlayable(c, state));

  // Keep the last 6 discarded cards for the alternating left/right fan stack!
  const visibleDiscard = useMemo(() => {
    const start = Math.max(0, state.discard.length - 6);
    return state.discard.slice(start).map((card, i) => ({
      card,
      stackIndex: start + i,
      isTop: start + i === state.discard.length - 1,
    }));
  }, [state.discard]);

  // Smart 1-row / 2-row hand layout so NO cards clip off-screen and the player name ALWAYS stays visible!
  const useTwoRows = myHand.length > 9;
  const handCardSize: "sm" | "md" = useTwoRows ? "sm" : "md";
  const cardPxWidth = handCardSize === "sm" ? 57 : 74;
  const teammateHandLen =
    relOpponents.top?.isTeammate && state.isTeams
      ? state.hands[relOpponents.top.seat]?.length || 0
      : 0;
  const teammateTwoRows = teammateHandLen > 9;
  const isCrowded = useTwoRows || teammateTwoRows;

  const handRows = useMemo(() => {
    if (!useTwoRows) return [myHand];
    const topCount = Math.ceil(myHand.length / 2);
    return [myHand.slice(0, topCount), myHand.slice(topCount)];
  }, [myHand, useTwoRows]);

  const computeRowMargin = useCallback(
    (rowLen: number) => {
      if (rowLen <= 1) return 0;
      const availableW = Math.max(250, arenaWidth - 24);
      const maxSpread = availableW - cardPxWidth;
      const idealStep = Math.floor(cardPxWidth * 0.64); // crisp overlapping showing top-left tab + half card
      const actualStep = Math.min(idealStep, Math.floor(maxSpread / (rowLen - 1)));
      return actualStep - cardPxWidth;
    },
    [arenaWidth, cardPxWidth]
  );

  // Determine end outcome & names
  const outcome: "win" | "loss" | "draw" = useMemo(() => {
    if (forcedLoss) {
      if (isOnline && online.winReason === "forfeit" && online.winnerSlot === online.myIndex) {
        return "win";
      }
      return "loss";
    }
    if (state.winnerSeat === null) return "draw";
    if (state.isTeams) {
      return state.winnerTeam === mySeat % 2 ? "win" : "loss";
    }
    return state.winnerSeat === mySeat ? "win" : "loss";
  }, [
    forcedLoss,
    isOnline,
    online.winReason,
    online.winnerSlot,
    online.myIndex,
    state.winnerSeat,
    state.isTeams,
    state.winnerTeam,
    mySeat,
  ]);

  const endReason = useMemo(() => {
    if (forcedLossReason) return forcedLossReason;
    if (state.winnerSeat === null) return "انتهت المباراة";
    if (state.isTeams) {
      return outcome === "win" ? "فاز فريقك (2vs2)!" : "فاز الفريق الخصم (2vs2)";
    }
    const winnerName = seatPlayers[state.winnerSeat]?.name || "لاعب";
    return outcome === "win" ? "أفرغت أوراقك بالكامل!" : `فاز ${winnerName}`;
  }, [forcedLossReason, state.winnerSeat, state.isTeams, outcome, seatPlayers]);

  // Visual 3D thickness layers for the draw deck
  const deckLayers = Math.min(5, Math.max(1, Math.ceil(state.deck.length / 16)));

  const currentTurnPlayer = seatPlayers[state.turn];
  const turnBannerLabel = isOver
    ? "انتهت المباراة"
    : isMyTurn
      ? "دورك الآن"
      : `دور ${currentTurnPlayer?.name || "اللاعب"}`;

  return (
    <div
      className="relative flex h-dvh w-full flex-col justify-between overflow-hidden px-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-0 text-white select-none"
      dir="ltr"
      onClick={() => setSelectedCardId(null)}
    >
      {/* Red Persian carpet background */}
      <img
        src={unoCarpetImg}
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 44%, rgba(16,4,4,0.14) 0%, rgba(10,2,2,0.44) 100%)",
        }}
      />

      {/* Inline keyframes for Wild Color Picker pop & color-choice wave pulse */}
      <style>{`@keyframes unoPickerPop { 0% { opacity: 0; transform: scale(0.72); } 100% { opacity: 1; transform: scale(1); } } @keyframes unoColorWave { 0% { opacity: 0.78; transform: scale(0.7); } 100% { opacity: 0; transform: scale(2.8); } }`}</style>

      {/* Bottom ambient blue glow when it is your turn (matches video frames f_01 / f_13) */}
      <div
        className={`pointer-events-none fixed inset-x-0 bottom-0 z-0 h-[230px] transition-opacity duration-500 ${
          isMyTurn ? "opacity-100" : "opacity-0"
        }`}
        style={{
          background:
            "radial-gradient(ellipse 80% 70% at 50% 100%, rgba(27,138,220,0.4) 0%, rgba(16,95,155,0.16) 45%, rgba(0,0,0,0) 78%)",
        }}
      />

      {/* Dedicated Top Bar: controls left, clear Arabic turn message centered, mode badge right */}
      <div className="relative z-30 flex w-full shrink-0 items-center justify-between gap-2 px-1 pt-2 pb-1">
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setConfirmSurrender(true);
            }}
            aria-label="استسلام"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#d7ab71]/35 bg-[#1b0708]/85 text-[#ff9f9f] backdrop-blur-sm transition active:scale-95"
          >
            <Flag className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMuted((m) => !m);
            }}
            aria-label={muted ? "تشغيل الصوت" : "كتم الصوت"}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#d7ab71]/35 bg-[#1b0708]/85 text-[#f0d5a8] backdrop-blur-sm transition active:scale-95"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Turn message banner showing clearly whose turn it is */}
        <div
          dir="rtl"
          className={`flex min-w-0 max-w-[54%] items-center justify-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-black shadow-md backdrop-blur-sm transition-all duration-300 ${
            isMyTurn
              ? "border-[#2ad5ba]/80 bg-[#0c2624]/88 text-[#b9fff2] shadow-[0_0_16px_rgba(42,213,186,0.32)]"
              : "border-[#d7ab71]/45 bg-[#1b0708]/85 text-[#ffe3a3]"
          }`}
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              isMyTurn ? "bg-[#2ad5ba] animate-pulse" : "bg-[#e6be7e]"
            }`}
          />
          <span className="truncate">{turnBannerLabel}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-[#d7ab71]/35 bg-[#1b0708]/85 px-2.5 py-1 text-[11px] font-black text-[#f0d5a8] backdrop-blur-sm tabular-nums">
          <span
            className="h-2.5 w-2.5 rounded-full transition-colors duration-300"
            style={{ backgroundColor: colorMeta.hex }}
          />
          <span>{state.isTeams ? "2vs2" : `${playerCount}p`}</span>
          {state.pendingDraw > 0 && (
            <span className="rounded-full bg-[#FF1F38] px-1.5 text-[10px] font-black text-white">
              +{state.pendingDraw}
            </span>
          )}
        </div>
      </div>

      {/* Top Seat(s) */}
      <div className="relative z-20 flex w-full shrink-0 flex-col items-center">
        {relOpponents.top && (
          <OpponentSeatView
            player={relOpponents.top}
            cardCount={state.hands[relOpponents.top.seat]?.length || 0}
            isActive={state.turn === relOpponents.top.seat && !isOver}
            skipped={skippedBannerSeat === relOpponents.top.seat}
            orientation="top"
            timeLeft={timeLeft}
            hand={
              relOpponents.top.isTeammate && state.isTeams
                ? state.hands[relOpponents.top.seat] || []
                : undefined
            }
            gameState={state}
            arenaWidth={arenaWidth}
          />
        )}

        {playerCount === 3 && (
          <div className="mt-10 flex w-full max-w-[390px] items-start justify-between px-3">
            {relOpponents.topLeft && (
              <OpponentSeatView
                player={relOpponents.topLeft}
                cardCount={state.hands[relOpponents.topLeft.seat]?.length || 0}
                isActive={state.turn === relOpponents.topLeft.seat && !isOver}
                skipped={skippedBannerSeat === relOpponents.topLeft.seat}
                orientation="left"
                timeLeft={timeLeft}
              />
            )}
            {relOpponents.topRight && (
              <OpponentSeatView
                player={relOpponents.topRight}
                cardCount={state.hands[relOpponents.topRight.seat]?.length || 0}
                isActive={state.turn === relOpponents.topRight.seat && !isOver}
                skipped={skippedBannerSeat === relOpponents.topRight.seat}
                orientation="right"
                timeLeft={timeLeft}
              />
            )}
          </div>
        )}
      </div>

      {/* Middle Arena: Side Opponents (4p) + Center Discard/Deck + Fading Curved Teal Arrows */}
      <div className="relative z-10 flex min-h-0 w-full flex-1 items-center justify-center">
        {/* Left Opponent (4p 2vs2) */}
        {relOpponents.left && (
          <div className="absolute left-1 top-1/2 -translate-y-1/2">
            <OpponentSeatView
              player={relOpponents.left}
              cardCount={state.hands[relOpponents.left.seat]?.length || 0}
              isActive={state.turn === relOpponents.left.seat && !isOver}
              skipped={skippedBannerSeat === relOpponents.left.seat}
              orientation="left"
              timeLeft={timeLeft}
            />
          </div>
        )}

        {/* Right Opponent (4p 2vs2) */}
        {relOpponents.right && (
          <div className="absolute right-1 top-1/2 -translate-y-1/2">
            <OpponentSeatView
              player={relOpponents.right}
              cardCount={state.hands[relOpponents.right.seat]?.length || 0}
              isActive={state.turn === relOpponents.right.seat && !isOver}
              skipped={skippedBannerSeat === relOpponents.right.seat}
              orientation="right"
              timeLeft={timeLeft}
            />
          </div>
        )}

        {/* Center Piles + Fading Curved Teal Direction Arrows matching video */}
        <div
          className={`relative flex w-[270px] items-center justify-center transition-transform duration-300 ${
            isCrowded ? "h-[184px] scale-[0.84]" : "h-[220px] scale-[0.95]"
          }`}
        >
          <svg
            viewBox="0 0 280 250"
            className={`pointer-events-none absolute inset-0 h-full w-full transition-transform duration-500 ${
              state.direction === -1 ? "-scale-x-100" : ""
            }`}
          >
            <defs>
              <linearGradient id="unoArrowTop" x1="1" y1="0" x2="0" y2="0">
                <stop offset="0%" stopColor="#2ad5ba" stopOpacity="0" />
                <stop offset="65%" stopColor="#2ad5ba" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#2ad5ba" stopOpacity="1" />
              </linearGradient>
              <linearGradient id="unoArrowBottom" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#2ad5ba" stopOpacity="0" />
                <stop offset="65%" stopColor="#2ad5ba" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#2ad5ba" stopOpacity="1" />
              </linearGradient>
            </defs>
            {/* Top arrow curving right-to-left */}
            <path
              d="M196 36 A96 64 0 0 0 92 36"
              fill="none"
              stroke="url(#unoArrowTop)"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <polygon points="82,40 100,26 101,47" fill="#2ad5ba" />

            {/* Bottom arrow curving left-to-right */}
            <path
              d="M84 214 A96 64 0 0 0 188 214"
              fill="none"
              stroke="url(#unoArrowBottom)"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <polygon points="198,210 180,224 179,203" fill="#2ad5ba" />
          </svg>

          <div className="relative z-10 flex items-center gap-7">
            {/* Discard Pile (Left): stacked last 6 cards alternating left/right angles! */}
            <div className="relative flex h-[126px] w-[88px] items-center justify-center">
              {/* Expanding vibrant wave ring when a Wild color is chosen */}
              {wildPulse && (
                <div
                  key={wildPulse.key}
                  className="pointer-events-none absolute -inset-2 rounded-[24px] border-[5px]"
                  style={{
                    borderColor: UNO_COLOR_META[wildPulse.color].hex,
                    boxShadow: `0 0 28px ${UNO_COLOR_META[wildPulse.color].glow}`,
                    animation: "unoColorWave 680ms cubic-bezier(0.16, 1, 0.3, 1) forwards",
                  }}
                />
              )}
              {/* Subtle ambient glow matching active color (shines brightly when Wild color chosen) */}
              <div
                className="pointer-events-none absolute -inset-3 rounded-[24px] blur-xl transition-colors duration-300"
                style={{ backgroundColor: colorMeta.glow, opacity: 0.55 }}
              />
              {visibleDiscard.map(({ card, stackIndex, isTop }) => {
                const { rot, tx, ty } = discardAngle(stackIndex, card.id);
                const appliedColor =
                  card.color === "wild"
                    ? card.chosenColor ?? (isTop ? state.activeColor : null)
                    : null;
                return (
                  <div
                    key={`${card.id}_${stackIndex}`}
                    className="absolute inset-0 flex items-center justify-center transition-transform duration-200"
                    style={{
                      transform: `translate(${tx}px, ${ty}px) rotate(${rot}deg)`,
                      zIndex: stackIndex,
                    }}
                  >
                    <UnoCard
                      card={card}
                      chosenColor={appliedColor}
                      size="lg"
                      className="!h-[118px] !w-[82px]"
                    />
                  </div>
                );
              })}
            </div>

            {/* Draw Deck (Right): 3D stacked slate edges + cyan-blue turn halo */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleDrawClick();
              }}
              disabled={!isMyTurn}
              className="relative flex h-[124px] w-[84px] cursor-pointer items-center justify-center border-0 bg-transparent p-0 transition-transform active:scale-95 disabled:cursor-default"
            >
              {/* Cyan-blue halo behind deck during your turn (matches f_01 / f_05 / f_08 / f_13) */}
              {isMyTurn && (
                <div
                  className={`pointer-events-none absolute -inset-[7px] rounded-[20px] transition-opacity duration-300 ${
                    !canPlayAny || state.pendingDraw > 0 ? "animate-pulse" : ""
                  }`}
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(46,162,226,0.75) 0%, rgba(28,125,196,0.85) 100%)",
                    boxShadow: "0 0 22px rgba(46,162,226,0.48)",
                  }}
                />
              )}

              {/* Stacked bottom 3D edges giving realistic deck thickness */}
              <div className="relative h-[116px] w-[80px]">
                {Array.from({ length: deckLayers }).map((_, i) => (
                  <div
                    key={i}
                    className="pointer-events-none absolute inset-x-0 rounded-[16px] border-b-[3px] border-[#8b96a4]"
                    style={{
                      top: `${(deckLayers - i) * 3}px`,
                      bottom: `-${(deckLayers - i) * 3}px`,
                      backgroundColor: i % 2 === 0 ? "#66717e" : "#7c8694",
                    }}
                  />
                ))}
                <div className="relative z-10 h-full w-full">
                  <UnoCard
                    faceDown
                    size="lg"
                    className="!h-[116px] !w-[80px] !rounded-[16px]"
                  />
                </div>

                {state.pendingDraw > 0 && isMyTurn && (
                  <span className="absolute inset-0 z-20 flex items-center justify-center rounded-[16px] bg-black/52 text-2xl font-black text-[#ffb70f] drop-shadow">
                    +{state.pendingDraw}
                  </span>
                )}
              </div>
            </button>
          </div>

          {/* Floating action callout pill */}
          {lastBanner && (
            <div className="pointer-events-none absolute -bottom-3 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#d7ab71]/35 bg-[#1b0708]/90 px-3.5 py-1 text-[11px] font-black text-[#ffe1a6] shadow-lg backdrop-blur-sm">
              {lastBanner}
            </div>
          )}
        </div>

        {/* Flying card actors overlay */}
        {flyingCards.map((fly) => (
          <FlyingCardActor key={fly.id} fly={fly} />
        ))}
      </div>

      {/* Bottom Area: Hand (1 row or balanced 2 rows) + Pinned Local Player Bar */}
      <div className="relative z-20 flex w-full shrink-0 flex-col items-center gap-1">
        {/* Pass button & subtle hint floated cleanly above hand so player card never jumps */}
        <div className="pointer-events-none relative flex min-h-0 w-full flex-col items-center">
          {isMyTurn && state.drawnPlayableCardId !== null && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handlePassClick();
              }}
              className="pointer-events-auto mb-1 cursor-pointer rounded-full border border-[#d7ab71]/45 bg-[#2a0c0e]/92 px-4 py-1 text-xs font-black text-[#fff4e3] shadow-lg backdrop-blur-sm transition active:scale-95"
            >
              تخطي الدور
            </button>
          )}
          {isMyTurn && (selectedCardId !== null || state.pendingDraw > 0) && (
            <div className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#1a0707]/80 px-2.5 py-0.5 text-[10px] font-bold text-[#ffe3a3] backdrop-blur-sm">
              {state.pendingDraw > 0
                ? `اسحب +${state.pendingDraw} أو العب +2/+4`
                : "اضغط مرة أخرى أو اسحب للأعلى للعب"}
            </div>
          )}
        </div>

        {/* Hand Container — 1 centered row up to 9 cards, balanced 2 stacked rows above 9 */}
        <div
          className={`flex w-full flex-col items-center justify-end pb-0.5 ${
            useTwoRows ? "pt-4" : "pt-5"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {handRows.map((rowCards, rowIdx) => {
            const rowMargin = computeRowMargin(rowCards.length);
            const isSecondRow = rowIdx === 1;
            const rowHasActiveCard = rowCards.some(
              (c) => c.id === selectedCardId || (dragState?.cardId === c.id && dragState.moved)
            );
            return (
              <div
                key={rowIdx}
                className={`relative flex items-end justify-center ${
                  isSecondRow ? "-mt-[34px]" : ""
                }`}
                style={{ zIndex: rowHasActiveCard ? 40 : rowIdx === 0 ? 10 : 20 }}
              >
                {rowCards.map((card, idx) => {
                  const playable = isMyTurn && isCardPlayable(card, state);
                  const isSelected = selectedCardId === card.id;
                  const isDragging = dragState?.cardId === card.id && dragState.moved;
                  const dragTilt = isDragging ? Math.max(-18, Math.min(18, dragState.dx * 0.08)) : 0;
                  const liftY = useTwoRows ? -20 : -26;

                  const transform = isDragging
                    ? `translate(${dragState.dx}px, ${dragState.dy - 22}px) rotate(${dragTilt}deg) scale(1.08)`
                    : isSelected
                      ? `translateY(${liftY}px) scale(1.06)`
                      : "translateY(0px) scale(1)";

                  return (
                    <div
                      key={card.id}
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        marginLeft: idx === 0 ? 0 : `${rowMargin}px`,
                        zIndex: isDragging ? 90 : isSelected ? 60 : idx + 1,
                        transform,
                        transition: isDragging
                          ? "none"
                          : "transform 170ms cubic-bezier(0.22, 1, 0.36, 1)",
                        touchAction: playable ? "none" : "auto",
                      }}
                      className={playable ? "cursor-grab active:cursor-grabbing" : "cursor-default"}
                    >
                      <UnoCard
                        card={card}
                        size={handCardSize}
                        dimmed={isMyTurn ? !playable : true}
                        selected={isSelected || isDragging}
                        onPointerDown={(e) => handleCardPointerDown(e, card)}
                      />
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Bottom Player Info Bar — pinned & always visible Connect 4-style banner card */}
        <div className="relative z-30 flex w-full max-w-[440px] shrink-0 items-center justify-center gap-2.5 px-2 pt-0.5">
          {(() => {
            const me = seatPlayers[mySeat];
            const myBanner = online.isSpectator
              ? me?.bannerUrl || null
              : me?.bannerUrl || customBanner;
            const myBorderClass = isMyTurn
              ? "border-[#2ad5ba]/90 shadow-[0_0_20px_rgba(42,213,186,0.45)]"
              : myBanner
                ? "border-[#d7ab71]/55"
                : "border-[#d7ab71]/35";
            return (
              <div
                className={`relative flex min-w-0 items-center gap-2.5 overflow-hidden rounded-2xl border px-2.5 py-1 shadow-md transition-all duration-200 ${
                  myBanner ? "" : "bg-[#1a0909]/82 backdrop-blur-sm"
                } ${myBorderClass}`}
              >
                <PlayerBannerBg
                  src={myBanner}
                  className="opacity-100"
                  overlayClassName="bg-[#1a0f08]/55"
                />
                <div className="relative z-10 shrink-0">
                  <PlayerAvatar
                    name={me?.name || playerName}
                    photoUrl={me?.photoUrl || playerAvatar}
                    frameId={me?.frameId || playerFrameId}
                    size="sm"
                    className="ring-2 ring-white/80 shadow-md"
                  />
                  {skippedBannerSeat === mySeat && (
                    <span className="absolute inset-0 z-20 flex items-center justify-center rounded-full bg-[#FF1F38]/92 text-white">
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
                        <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="3" />
                        <line x1="6.5" y1="17.5" x2="17.5" y2="6.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                      </svg>
                    </span>
                  )}
                  {myHand.length === 1 && (
                    <span className="absolute -right-2 -top-1 z-20 rounded-full bg-[#FF1F38] px-1.5 text-[8px] font-black text-white shadow">
                      UNO
                    </span>
                  )}
                </div>
                <div className="relative z-10 flex min-w-0 flex-col items-start leading-tight">
                  <div className="flex max-w-[165px] items-center gap-1.5">
                    <span className="truncate text-[14px] font-extrabold text-[#fff4e3] drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
                      {me?.name || playerName}
                    </span>
                    {state.isTeams && !online.isSpectator && (
                      <span className="shrink-0 rounded bg-emerald-500/40 px-1.5 py-[1px] text-[9px] font-black text-emerald-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
                        فريقك
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 text-[12px] font-black tabular-nums">
                    <span
                      className={
                        isMyTurn
                          ? "text-[#2ad5ba] drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
                          : "text-[#ffe3a3] drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
                      }
                    >
                      {myHand.length}
                    </span>
                    <MiniCardCountIcon active={isMyTurn} />
                    {isMyTurn && (
                      <span className="ms-1 text-[11px] font-extrabold text-[#9beee0] drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                        {timeLeft}s
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Exact Black-Framed Diamond 4-Color Picker with instant 4-wedge color flood */}
      {wildPendingCard && (
        <WildColorPicker
          direction={state.direction}
          pendingCard={wildPendingCard}
          onStartPick={() => playColorPickSound(ensureAudio(), muted)}
          onCancel={() => setWildPendingCard(null)}
          onSelect={(color) => commitPlayCard(wildPendingCard, color)}
        />
      )}

      <SurrenderConfirmModal
        open={confirmSurrender}
        onCancel={() => setConfirmSurrender(false)}
        onConfirm={handleConfirmSurrender}
      />

      {isOver && (
        <GameEndScreen
          outcome={outcome}
          reason={endReason}
          surrenderStage={forcedLossReason === "اخترت الاستسلام" ? "early" : "none"}
          playerName={seatPlayers[mySeat]?.name || playerName}
          playerAvatar={seatPlayers[mySeat]?.photoUrl || playerAvatar}
          playerFrameId={seatPlayers[mySeat]?.frameId || playerFrameId}
          botName={
            state.winnerSeat !== null && state.winnerSeat !== mySeat
              ? seatPlayers[state.winnerSeat]?.name || botName
              : seatPlayers.find((p) => p.seat !== mySeat)?.name || botName
          }
          botAvatar={
            state.winnerSeat !== null && state.winnerSeat !== mySeat
              ? seatPlayers[state.winnerSeat]?.photoUrl || botAvatar
              : seatPlayers.find((p) => p.seat !== mySeat)?.photoUrl || botAvatar
          }
          botFrameId={
            state.winnerSeat !== null && state.winnerSeat !== mySeat
              ? seatPlayers[state.winnerSeat]?.frameId
              : seatPlayers.find((p) => p.seat !== mySeat)?.frameId
          }
          preview={
            <div className="relative flex h-[180px] w-full items-center justify-center gap-4 overflow-hidden p-4">
              <img
                src={unoCarpetImg}
                alt=""
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-0 bg-[#140404]/30" />
              <UnoCard
                card={topCard}
                chosenColor={topCard.color === "wild" ? state.activeColor : null}
                size="md"
                className="relative z-10 rotate-[-6deg]"
              />
              <UnoCard faceDown size="md" className="relative z-10 rotate-[5deg]" />
            </div>
          }
          onRematch={() => resetMatch()}
          onExit={onExit}
        />
      )}
    </div>
  );
}

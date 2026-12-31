import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Coins, Crown, LogOut, Volume2, VolumeX } from "lucide-react";
import purpleFeltBg from "../../assets/images/memory_purple_felt.jpg";
import { useGameReward, type SurrenderStage } from "../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../miniapp/PlayerAvatar";
import { PlayerBannerBg } from "../../miniapp/PlayerBannerBg";
import { createSeededRng, seededShuffle } from "../../miniapp/seededRng";
import { DEFAULT_CARD_ID, getCardById } from "../../miniapp/shopCatalog";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";
import { MEMORY_ICON_DECK, MemoryCardIcon } from "./MemoryIcons";

type Difficulty = "سهل" | "متوسط" | "صعب";

const TOTAL_PAIRS = 15; // 5 x 6 = 30 cards
const TARGET_WIN_PAIRS = 8; // First to 8 pairs in 1v1 and 2v2
const GRID_COLS = 5;
const TURN_DURATION_MS = 22000;
const MUTE_STORAGE_KEY = "loki_memory_muted_v1";
const FLY_DURATION_MS = 640;

const TEAM_PALETTES = [
  { border: "#facc15", glow: "rgba(250,204,21,0.55)", text: "#1a1026", chipBg: "rgba(250,204,21,0.92)", label: "الفريق الأول" },
  { border: "#fb7185", glow: "rgba(251,113,133,0.55)", text: "#ffffff", chipBg: "rgba(225,29,72,0.92)", label: "الفريق الثاني" },
];

const COUNTDOWN_STYLES: Record<number, { color: string; shadow: string; halo: string }> = {
  3: {
    color: "#ff5a5f",
    shadow: "0 8px 28px rgba(255,90,95,0.7), 0 3px 0 #7f1d1d",
    halo: "radial-gradient(circle, rgba(255,90,95,0.34) 0%, transparent 68%)",
  },
  2: {
    color: "#facc15",
    shadow: "0 8px 28px rgba(250,204,21,0.7), 0 3px 0 #713f12",
    halo: "radial-gradient(circle, rgba(250,204,21,0.34) 0%, transparent 68%)",
  },
  1: {
    color: "#2dd4bf",
    shadow: "0 8px 28px rgba(45,212,191,0.7), 0 3px 0 #134e4a",
    halo: "radial-gradient(circle, rgba(45,212,191,0.34) 0%, transparent 68%)",
  },
};

const STACK_ANGLES = [-12, -3, 6, 12, -8, 3, 9, -5];

interface CardItem {
  index: number;
  value: string;
  matchedBySlot: number | null;
}

interface PairLogEntry {
  slot: number;
  team: number;
  iconId: string;
}

interface FlyingCard {
  id: string;
  iconId: string;
  startX: number;
  startY: number;
  width: number;
  height: number;
  dx: number;
  dy: number;
  endRotate: number;
  active: boolean;
}

type FeedbackState = "none" | "match" | "mismatch";

function createDeck(seed?: number): CardItem[] {
  const useSeed = typeof seed === "number" && seed > 0;
  const rng = useSeed ? createSeededRng(seed) : Math.random;
  const chosen = seededShuffle(MEMORY_ICON_DECK, rng).slice(0, TOTAL_PAIRS);
  const doubled = seededShuffle([...chosen, ...chosen], rng);
  return doubled.map((icon, index) => ({
    index,
    value: icon.id,
    matchedBySlot: null,
  }));
}

function getTeamForSlot(slot: number, teamProp?: number | null): number {
  if (teamProp === 0 || teamProp === 1) return teamProp;
  return slot % 2 === 0 ? 0 : 1;
}

function truncateName(name: string, maxChars: number): string {
  const trimmed = (name || "").trim();
  if (trimmed.length <= maxChars) return trimmed;
  return `${trimmed.slice(0, maxChars).trim()}…`;
}

/** Stacked tilted mini white cards (each newly won pair flies in and layers smoothly on top). */
function MiniCardStack({
  icons,
  compact = false,
  anchorRef,
}: {
  icons: string[];
  compact?: boolean;
  anchorRef?: (el: HTMLDivElement | null) => void;
}) {
  const visible = icons.slice(-5);
  return (
    <div
      ref={anchorRef}
      aria-hidden="true"
      className={`relative flex shrink-0 items-center justify-center ${
        compact ? "h-6 w-8" : "h-9 w-11"
      }`}
    >
      {visible.length === 0 ? (
        <span
          className={`block rounded-[5px] border border-dashed border-white/30 ${
            compact ? "h-5 w-4" : "h-8 w-6"
          }`}
        />
      ) : (
        visible.map((iconId, idx) => {
          const angle =
            STACK_ANGLES[(icons.length - visible.length + idx) % STACK_ANGLES.length];
          const offsetX = (idx - (visible.length - 1) / 2) * (compact ? 4 : 6);
          const offsetY = (idx % 2 === 0 ? 0.5 : -0.5) * (compact ? 1 : 1.5);
          return (
            <div
              key={`${iconId}-${idx}-${icons.length}`}
              className={`absolute flex items-center justify-center rounded-[5px] border-[1.25px] border-[#1c0c2e]/90 bg-white shadow-[0_2px_5px_rgba(0,0,0,0.45)] transition-transform duration-300 ${
                compact ? "h-6 w-[19px]" : "h-8 w-[26px]"
              }`}
              style={{
                zIndex: idx + 1,
                transform: `translate(${offsetX}px, ${offsetY}px) rotate(${angle}deg)`,
              }}
            >
              <MemoryCardIcon id={iconId} />
            </div>
          );
        })
      )}
    </div>
  );
}

/** End-screen pair slot showing a stacked double card (viewer's own collected icon OR viewer's local card back). */
function EndPairSlot({
  iconId,
  cardBackImage,
}: {
  iconId: string | null;
  cardBackImage: string;
}) {
  if (iconId) {
    return (
      <div className="relative h-[68px] w-[54px] shrink-0">
        {/* Back offset duplicate card */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -translate-x-[5px] translate-y-[1px] rounded-[9px] border-[1.75px] border-[#12061e] bg-[#f1ebf8] shadow-[0_4px_10px_rgba(0,0,0,0.42)]"
        />
        {/* Front matched card */}
        <div className="relative flex h-full w-full items-center justify-center rounded-[9px] border-[1.75px] border-[#12061e] bg-white shadow-[0_4px_12px_rgba(0,0,0,0.48)]">
          <MemoryCardIcon id={iconId} />
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-[68px] w-[54px] shrink-0 opacity-95">
      {/* Back offset duplicate card */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -translate-x-[5px] translate-y-[1px] overflow-hidden rounded-[9px] border-[1.75px] border-[#12061e] bg-[#260b36] shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
      >
        <img
          src={cardBackImage}
          alt=""
          draggable={false}
          className="h-full w-full object-cover opacity-80"
        />
      </div>
      {/* Front uncollected card back (STRICT LOCAL ONLY) */}
      <div className="relative h-full w-full overflow-hidden rounded-[9px] border-[1.75px] border-[#12061e] bg-[#260b36] shadow-[0_4px_12px_rgba(0,0,0,0.5)]">
        <img
          src={cardBackImage}
          alt=""
          draggable={false}
          className="h-full w-full object-cover"
        />
        <div className="pointer-events-none absolute inset-[2px] rounded-[6px] border border-dashed border-white/25" />
      </div>
    </div>
  );
}

interface MemoryAudio {
  flip: () => void;
  match: () => void;
  mismatch: () => void;
  tick: (n: number) => void;
  win: () => void;
  loss: () => void;
}

function useMemoryAudio(muted: boolean): MemoryAudio {
  const ctxRef = useRef<AudioContext | null>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const ensureCtx = useCallback((): AudioContext | null => {
    if (mutedRef.current || typeof window === "undefined") return null;
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      if (!ctxRef.current) ctxRef.current = new AC();
      if (ctxRef.current.state === "suspended") {
        void ctxRef.current.resume().catch(() => {});
      }
      return ctxRef.current;
    } catch {
      return null;
    }
  }, []);

  const tone = useCallback(
    (
      freq: number,
      duration: number,
      type: OscillatorType = "sine",
      gainVal = 0.08,
      delay = 0,
      endFreq?: number
    ) => {
      const ctx = ensureCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(gainVal, now + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch {}
    },
    [ensureCtx]
  );

  return useMemo<MemoryAudio>(
    () => ({
      flip: () => tone(420, 0.075, "triangle", 0.065, 0, 580),
      match: () => {
        tone(523.25, 0.14, "sine", 0.085, 0);
        tone(659.25, 0.18, "sine", 0.085, 0.085);
        tone(783.99, 0.24, "triangle", 0.065, 0.17);
      },
      // Soft, pleasant double wooden "nope" tap
      mismatch: () => {
        tone(300, 0.1, "sine", 0.07, 0, 235);
        tone(220, 0.14, "sine", 0.06, 0.095, 165);
      },
      tick: (n: number) => {
        if (n === 1) tone(784, 0.22, "triangle", 0.085, 0, 880);
        else tone(440, 0.14, "triangle", 0.07, 0);
      },
      win: () => {
        tone(523.25, 0.16, "triangle", 0.085, 0);
        tone(659.25, 0.16, "triangle", 0.085, 0.12);
        tone(783.99, 0.2, "triangle", 0.085, 0.24);
        tone(1046.5, 0.36, "triangle", 0.095, 0.36);
      },
      loss: () => {
        tone(392, 0.22, "sine", 0.065, 0, 349);
        tone(311, 0.28, "sine", 0.055, 0.18, 261);
      },
    }),
    [tone]
  );
}

interface SeatView {
  slot: number;
  name: string;
  photoUrl: string | null;
  frameId: string | null;
  bannerUrl: string | null;
  isBot?: boolean;
  isSelf?: boolean;
  score: number;
  collected: string[];
  active: boolean;
  team?: number;
}

/** Open player row sitting cleanly on the rich purple velvet felt (or custom banner if equipped). */
function PlayerPlate({
  seat,
  compact,
  targetPairs,
  accentColor,
  stackRef,
}: {
  seat: SeatView;
  compact: boolean;
  targetPairs: number | null;
  accentColor: string;
  stackRef: (el: HTMLDivElement | null) => void;
}) {
  const displayName = compact ? truncateName(seat.name, 9) : seat.name;
  const hasBanner = Boolean(seat.bannerUrl);

  const containerClass = compact
    ? hasBanner
      ? "relative flex min-w-0 items-center justify-between gap-1.5 overflow-hidden rounded-2xl border px-2 py-1.5 shadow-sm transition-all duration-300"
      : "relative flex min-w-0 items-center justify-between gap-1.5 rounded-2xl border bg-[#1b0829]/35 px-2 py-1.5 backdrop-blur-[1px] transition-all duration-300"
    : hasBanner
      ? "relative flex w-full items-center justify-start gap-2.5 overflow-hidden rounded-2xl border px-3 py-1.5 shadow-sm transition-all duration-300"
      : "relative flex w-full items-center justify-start gap-2.5 py-0.5 transition-all duration-300";

  return (
    <div
      className={containerClass}
      style={
        hasBanner || compact
          ? {
              borderColor: seat.active
                ? accentColor
                : hasBanner
                  ? "rgba(255,255,255,0.28)"
                  : "rgba(255,255,255,0.16)",
              boxShadow: seat.active ? `0 0 16px ${accentColor}66` : undefined,
            }
          : undefined
      }
    >
      {hasBanner && (
        <PlayerBannerBg
          src={seat.bannerUrl}
          className="opacity-100"
          overlayClassName={seat.active ? "bg-[#1a0826]/38" : "bg-[#1a0826]/55"}
        />
      )}

      {/* Avatar on the RIGHT edge (RTL start) */}
      <div
        className="relative z-10 shrink-0 rounded-full"
        style={{
          boxShadow: seat.active
            ? `0 0 0 2.5px ${accentColor}, 0 0 14px ${accentColor}99`
            : "0 2px 7px rgba(0,0,0,0.45)",
        }}
      >
        <PlayerAvatar
          name={seat.name}
          photoUrl={seat.photoUrl}
          frameId={seat.frameId}
          isBot={seat.isBot}
          size="sm"
          className={compact ? "!h-9 !w-9" : "!h-11 !w-11"}
        />
      </div>

      {/* Name, score & stacked mini cards cleanly beside avatar */}
      <div
        className={`relative z-10 flex min-w-0 flex-1 items-center ${
          compact ? "justify-between gap-1" : "justify-start gap-2.5"
        }`}
      >
        <div className="flex min-w-0 flex-col items-start">
          <span
            className={`font-black leading-tight text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)] ${
              compact
                ? "max-w-[76px] truncate text-[11px]"
                : "whitespace-normal break-words text-start text-[15px] leading-snug"
            }`}
          >
            {displayName}
          </span>
          <div className="mt-0.5 flex items-center gap-2">
            <span
              className={`font-black leading-none tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)] ${
                compact ? "text-[12px]" : "text-[15px]"
              }`}
              style={{ color: seat.active ? "#fde047" : "#f5ebff" }}
            >
              {seat.score}
              {targetPairs !== null ? `/${targetPairs}` : ""}
            </span>
            {!compact && (
              <MiniCardStack icons={seat.collected} compact={false} anchorRef={stackRef} />
            )}
          </div>
        </div>

        {compact && (
          <MiniCardStack icons={seat.collected} compact anchorRef={stackRef} />
        )}
      </div>
    </div>
  );
}

interface MemoryMatchGameProps {
  difficulty: Difficulty;
  /** Offline bot match mode: 1v1 or 2v2 with a bot teammate vs 2 bots. */
  botMode?: "1vs1" | "2vs2";
  /** Strictly local viewer's equipped card back ID — NEVER broadcast online. */
  equippedCardId?: string;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName?: string;
  botAvatar?: string | null;
  onExit: () => void;
}

export function MemoryMatchGame({
  difficulty,
  botMode = "1vs1",
  equippedCardId,
  playerName,
  playerAvatar,
  playerFrameId,
  botName = "Loki",
  botAvatar,
  onExit,
}: MemoryMatchGameProps) {
  const { awardMatchResult, customBanner } = useGameReward();
  const online = useOnlineMatch();
  const isOnline = online.isOnline;

  // STRICT PRIVACY: Only show the local viewer's equipped card back to themselves.
  // Spectators always see the default golden cat card back.
  const localCardBack = useMemo(
    () => getCardById(online.isSpectator ? DEFAULT_CARD_ID : equippedCardId),
    [online.isSpectator, equippedCardId]
  );

  useEffect(() => {
    const img = new Image();
    img.src = localCardBack.image;
  }, [localCardBack.image]);

  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(MUTE_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, next ? "1" : "0");
      } catch {}
      return next;
    });
  };
  const audio = useMemoryAudio(muted);
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const activePlayers = useMemo(() => {
    if (!isOnline) return [];
    return online.players
      .map((p, idx) => (p ? { ...p, slot: idx } : null))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [isOnline, online.players]);

  const playerCount = isOnline
    ? Math.max(2, activePlayers.length)
    : botMode === "2vs2"
      ? 4
      : 2;
  const isTeamMode = isOnline
    ? online.mode === "2vs2" || playerCount >= 4
    : botMode === "2vs2";
  const isFfa3 = isOnline && !isTeamMode && playerCount === 3;
  const hasWinTarget = !isFfa3;
  const mySlot = isOnline ? online.myIndex : 0;

  const slotToTeam = useCallback(
    (slot: number): number => {
      if (!isOnline) return slot % 2 === 0 ? 0 : 1;
      const found = activePlayers.find((p) => p.slot === slot);
      return getTeamForSlot(slot, found?.team ?? null);
    },
    [isOnline, activePlayers]
  );
  const slotToTeamRef = useRef(slotToTeam);
  slotToTeamRef.current = slotToTeam;

  const myTeam = isTeamMode ? slotToTeam(mySlot) : 0;

  const [seedBase, setSeedBase] = useState(() => (isOnline ? online.seed : 0));
  const [cards, setCards] = useState<CardItem[]>(() =>
    createDeck(isOnline ? online.seed : undefined)
  );
  const [first, setFirst] = useState<number | null>(null);
  const [second, setSecond] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>("none");
  const [turnSlot, setTurnSlot] = useState<number>(() => (isOnline ? online.turnIndex : 0));
  const [scoresBySlot, setScoresBySlot] = useState<Record<number, number>>({});
  const [collectedBySlot, setCollectedBySlot] = useState<Record<number, string[]>>({});
  const [pairsLog, setPairsLog] = useState<PairLogEntry[]>([]);
  const [flyingCards, setFlyingCards] = useState<FlyingCard[]>([]);
  const [busy, setBusy] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(3);
  const [countdownRun, setCountdownRun] = useState(1);
  const [surrendered, setSurrendered] = useState(false);
  const [oppSurrendered, setOppSurrendered] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [turnElapsedMs, setTurnElapsedMs] = useState(0);
  const [earnedCoins, setEarnedCoins] = useState(0);

  const cardElsRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const stackElsRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const cardsRef = useRef<CardItem[]>(cards);
  cardsRef.current = cards;
  const firstRef = useRef<number | null>(first);
  firstRef.current = first;
  const secondRef = useRef<number | null>(second);
  secondRef.current = second;
  const memoryRef = useRef<Map<number, string>>(new Map());
  const timersRef = useRef<number[]>([]);
  const finishSentRef = useRef(false);
  const outcomePlayedRef = useRef(false);
  const awardedRef = useRef(false);
  const hasReplayEventsRef = useRef(false);
  const scoresRef = useRef<Record<number, number>>(scoresBySlot);
  scoresRef.current = scoresBySlot;
  const collectedRef = useRef<Record<number, string[]>>(collectedBySlot);
  collectedRef.current = collectedBySlot;
  const turnStartRef = useRef<number>(Date.now());
  const timeoutFiredRef = useRef(false);

  const clearPendingTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => () => clearPendingTimers(), [clearPendingTimers]);

  // Trigger colorful 3 -> 2 -> 1 countdown on fresh matches/rematches.
  useEffect(() => {
    if (countdownRun === 0) return;
    if (hasReplayEventsRef.current) {
      setCountdown(null);
      return;
    }
    if (isOnline && online.status !== "playing") return;

    setCountdown(3);
    audioRef.current.tick(3);
    const t1 = window.setTimeout(() => {
      setCountdown(2);
      audioRef.current.tick(2);
    }, 900);
    const t2 = window.setTimeout(() => {
      setCountdown(1);
      audioRef.current.tick(1);
    }, 1800);
    const t3 = window.setTimeout(() => {
      setCountdown(null);
      turnStartRef.current = Date.now();
      timeoutFiredRef.current = false;
      setTurnElapsedMs(0);
    }, 2650);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [countdownRun, isOnline, online.status]);

  const teamScores = useMemo(() => {
    const totals: [number, number] = [0, 0];
    if (!isTeamMode) return totals;
    if (!isOnline) {
      totals[0] = (scoresBySlot[0] || 0) + (scoresBySlot[2] || 0);
      totals[1] = (scoresBySlot[1] || 0) + (scoresBySlot[3] || 0);
      return totals;
    }
    for (const p of activePlayers) {
      const t = getTeamForSlot(p.slot, p.team ?? null);
      totals[t] += scoresBySlot[p.slot] || 0;
    }
    return totals;
  }, [isTeamMode, isOnline, activePlayers, scoresBySlot]);

  const totalMatchedPairs = useMemo(
    () => cards.filter((c) => c.matchedBySlot !== null).length / 2,
    [cards]
  );

  const reachedTarget = isTeamMode
    ? teamScores[0] >= TARGET_WIN_PAIRS || teamScores[1] >= TARGET_WIN_PAIRS
    : hasWinTarget
      ? Object.values(scoresBySlot).some((v) => v >= TARGET_WIN_PAIRS)
      : false;

  const allMatched = totalMatchedPairs >= TOTAL_PAIRS;
  const finished = surrendered || oppSurrendered || reachedTarget || allMatched;

  const recallChance =
    difficulty === "سهل" ? 0.25 : difficulty === "متوسط" ? 0.55 : 0.9;

  const getNextSlot = useCallback(
    (curr: number): number => {
      if (!isOnline) {
        return (curr + 1) % (botMode === "2vs2" ? 4 : 2);
      }
      const slots = activePlayers.map((p) => p.slot).sort((a, b) => a - b);
      if (slots.length < 2) return curr;
      const pos = slots.indexOf(curr);
      return slots[(pos + 1) % slots.length];
    },
    [isOnline, botMode, activePlayers]
  );
  const getNextSlotRef = useRef(getNextSlot);
  getNextSlotRef.current = getNextSlot;

  const resetTurnTimer = useCallback(() => {
    turnStartRef.current = Date.now();
    timeoutFiredRef.current = false;
    setTurnElapsedMs(0);
  }, []);

  const reset = useCallback(
    (nextSeed?: number, nextTurn?: number) => {
      clearPendingTimers();
      const s = isOnline ? (nextSeed ?? online.seed) : 0;
      const deck = createDeck(isOnline ? s : undefined);
      setSeedBase(s);
      setCards(deck);
      cardsRef.current = deck;
      setFirst(null);
      firstRef.current = null;
      setSecond(null);
      secondRef.current = null;
      setFeedback("none");
      setTurnSlot(typeof nextTurn === "number" ? nextTurn : 0);
      setScoresBySlot({});
      scoresRef.current = {};
      setCollectedBySlot({});
      collectedRef.current = {};
      setPairsLog([]);
      setFlyingCards([]);
      setBusy(false);
      setSurrendered(false);
      setOppSurrendered(false);
      setConfirmSurrender(false);
      setEarnedCoins(0);
      memoryRef.current.clear();
      finishSentRef.current = false;
      outcomePlayedRef.current = false;
      awardedRef.current = false;
      hasReplayEventsRef.current = false;
      resetTurnTimer();
      setCountdown(3);
      setCountdownRun((r) => r + 1);
    },
    [clearPendingTimers, isOnline, online.seed, resetTurnTimer]
  );

  useEffect(() => {
    if (!isOnline || hasReplayEventsRef.current) return;
    if (
      totalMatchedPairs === 0 &&
      first === null &&
      second === null &&
      online.seed > 0 &&
      online.seed !== seedBase
    ) {
      const deck = createDeck(online.seed);
      setSeedBase(online.seed);
      setCards(deck);
      cardsRef.current = deck;
      setTurnSlot(online.turnIndex);
    }
  }, [isOnline, online.seed, online.turnIndex, seedBase, totalMatchedPairs, first, second]);

  useEffect(() => {
    resetTurnTimer();
  }, [turnSlot, resetTurnTimer]);

  const recordCollectedPair = useCallback((actorSlot: number, iconId: string) => {
    setScoresBySlot((prev) => {
      const next = { ...prev, [actorSlot]: (prev[actorSlot] || 0) + 1 };
      scoresRef.current = next;
      return next;
    });
    setCollectedBySlot((prev) => {
      const next = { ...prev, [actorSlot]: [...(prev[actorSlot] || []), iconId] };
      collectedRef.current = next;
      return next;
    });
    setPairsLog((prev) => [
      ...prev,
      { slot: actorSlot, team: slotToTeamRef.current(actorSlot), iconId },
    ]);
  }, []);

  const applyReplayFlip2 = useCallback(
    (a: number, b: number, actorSlot: number, nextTurn: number) => {
      const deck = cardsRef.current;
      const ca = deck[a];
      const cb = deck[b];
      if (!ca || !cb || ca.matchedBySlot !== null || cb.matchedBySlot !== null) return;
      hasReplayEventsRef.current = true;
      setCountdown(null);
      if (ca.value === cb.value) {
        const updated = deck.map((c) =>
          c.index === a || c.index === b ? { ...c, matchedBySlot: actorSlot } : c
        );
        cardsRef.current = updated;
        setCards(updated);
        recordCollectedPair(actorSlot, ca.value);
      }
      setFirst(null);
      firstRef.current = null;
      setSecond(null);
      secondRef.current = null;
      setFeedback("none");
      setBusy(false);
      setTurnSlot(typeof nextTurn === "number" ? nextTurn : getNextSlotRef.current(actorSlot));
    },
    [recordCollectedPair]
  );

  // Smooth flying card animation from matched grid slots straight onto the winning player's mini card stack
  const launchFlyToStack = useCallback(
    (a: number, b: number, iconId: string, actorSlot: number) => {
      const elA = cardElsRef.current.get(a);
      const elB = cardElsRef.current.get(b);
      const stackEl = stackElsRef.current.get(actorSlot);
      if (!elA || !elB || !stackEl) {
        recordCollectedPair(actorSlot, iconId);
        return;
      }

      const targetRect = stackEl.getBoundingClientRect();
      const targetCx = targetRect.left + targetRect.width / 2;
      const targetCy = targetRect.top + targetRect.height / 2;
      const stamp = `${Date.now()}-${a}-${b}`;
      const existingCount = (collectedRef.current[actorSlot] || []).length;
      const endAngle = STACK_ANGLES[existingCount % STACK_ANGLES.length];

      const makeFlight = (el: HTMLDivElement, suffix: string, angleDelta: number): FlyingCard => {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        return {
          id: `${stamp}-${suffix}`,
          iconId,
          startX: r.left,
          startY: r.top,
          width: r.width,
          height: r.height,
          dx: targetCx - cx,
          dy: targetCy - cy,
          endRotate: endAngle + angleDelta,
          active: false,
        };
      };

      const pair = [makeFlight(elA, "a", -6), makeFlight(elB, "b", 6)];
      const ids = new Set(pair.map((p) => p.id));
      setFlyingCards((prev) => [...prev, ...pair]);

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setFlyingCards((prev) =>
            prev.map((fc) => (ids.has(fc.id) ? { ...fc, active: true } : fc))
          );
        });
      });

      schedule(() => {
        setFlyingCards((prev) => prev.filter((fc) => !ids.has(fc.id)));
        recordCollectedPair(actorSlot, iconId);
      }, FLY_DURATION_MS);
    },
    [schedule, recordCollectedPair]
  );

  const resolvePair = useCallback(
    (a: number, b: number, actorSlot: number) => {
      const deck = cardsRef.current;
      const ca = deck[a];
      const cb = deck[b];
      if (!ca || !cb) {
        setBusy(false);
        return;
      }
      memoryRef.current.set(a, ca.value);
      memoryRef.current.set(b, cb.value);

      if (ca.value === cb.value) {
        setFeedback("match");
        audioRef.current.match();
        schedule(() => {
          setCards((prev) => {
            const updated = prev.map((c) =>
              c.index === a || c.index === b ? { ...c, matchedBySlot: actorSlot } : c
            );
            cardsRef.current = updated;
            return updated;
          });
          setFirst(null);
          firstRef.current = null;
          setSecond(null);
          secondRef.current = null;
          setFeedback("none");
          launchFlyToStack(a, b, ca.value, actorSlot);
          schedule(() => {
            setBusy(false);
            resetTurnTimer();
          }, 260);
        }, 420);
      } else {
        setFeedback("mismatch");
        audioRef.current.mismatch();
        schedule(() => {
          setFirst(null);
          firstRef.current = null;
          setSecond(null);
          secondRef.current = null;
          setFeedback("none");
          setTurnSlot(getNextSlotRef.current(actorSlot));
          setBusy(false);
          resetTurnTimer();
        }, 840);
      }
    },
    [schedule, resetTurnTimer, launchFlyToStack]
  );

  const resolvePairRef = useRef(resolvePair);
  resolvePairRef.current = resolvePair;
  const onlineRef = useRef(online);
  onlineRef.current = online;

  const isMyTurn =
    !online.isSpectator &&
    !finished &&
    countdown === null &&
    (!isOnline || online.status === "playing") &&
    turnSlot === mySlot;

  useEffect(() => {
    if (finished || countdown !== null || (isOnline && online.status !== "playing")) return;
    const id = window.setInterval(() => {
      const elapsed = Date.now() - turnStartRef.current;
      setTurnElapsedMs(Math.min(TURN_DURATION_MS, elapsed));
      if (elapsed >= TURN_DURATION_MS && !timeoutFiredRef.current && isMyTurn && !busy) {
        timeoutFiredRef.current = true;
        const nextTurn = getNextSlotRef.current(mySlot);
        setFirst(null);
        firstRef.current = null;
        setSecond(null);
        secondRef.current = null;
        setFeedback("none");
        setTurnSlot(nextTurn);
        if (isOnline) {
          onlineRef.current.sendMove("timeout", {}, { nextTurn });
        }
      }
    }, 120);
    return () => window.clearInterval(id);
  }, [finished, countdown, isOnline, online.status, isMyTurn, busy, mySlot]);

  const handlePlayerFlip = (idx: number) => {
    if (finished || busy || countdown !== null || !isMyTurn) return;
    const card = cardsRef.current[idx];
    if (!card || card.matchedBySlot !== null) return;
    if (idx === firstRef.current || idx === secondRef.current) return;

    audioRef.current.flip();

    if (firstRef.current === null) {
      setFirst(idx);
      firstRef.current = idx;
      memoryRef.current.set(idx, card.value);
      resetTurnTimer();
      if (isOnline) online.sendMove("flip1", { idx });
    } else if (secondRef.current === null) {
      const a = firstRef.current;
      setSecond(idx);
      secondRef.current = idx;
      setBusy(true);
      if (isOnline) {
        const isMatch = cardsRef.current[a]?.value === card.value;
        const nextTurn = isMatch ? mySlot : getNextSlot(mySlot);
        online.sendMove("flip2", { a, b: idx }, { nextTurn });
      }
      resolvePair(a, idx, mySlot);
    }
  };

  useEffect(() => {
    if (!isOnline) return;
    return onlineRef.current.subscribe((pkt) => {
      if (pkt.type === "rematch_start") {
        reset(pkt.seed, pkt.turn);
        return;
      }
      if (pkt.type === "event" && pkt.event.kind === "timeout") {
        if (!pkt.isReplay && pkt.event.fromSlot === onlineRef.current.myIndex) return;
        if (pkt.isReplay) {
          hasReplayEventsRef.current = true;
          setCountdown(null);
        }
        setFirst(null);
        firstRef.current = null;
        setSecond(null);
        secondRef.current = null;
        setFeedback("none");
        setBusy(false);
        setTurnSlot(
          typeof pkt.event.nextTurn === "number"
            ? pkt.event.nextTurn
            : getNextSlotRef.current(pkt.event.fromSlot)
        );
        resetTurnTimer();
        return;
      }
      if (pkt.type === "event" && pkt.event.kind === "flip1") {
        if (!pkt.isReplay && pkt.event.fromSlot === onlineRef.current.myIndex) return;
        const d = pkt.event.payload as { idx?: number } | null;
        if (typeof d?.idx === "number") {
          if (pkt.isReplay) {
            hasReplayEventsRef.current = true;
            setCountdown(null);
          } else {
            audioRef.current.flip();
            resetTurnTimer();
          }
          setFirst(d.idx);
          firstRef.current = d.idx;
        }
        return;
      }
      if (pkt.type === "event" && pkt.event.kind === "flip2") {
        if (!pkt.isReplay && pkt.event.fromSlot === onlineRef.current.myIndex) return;
        const d = pkt.event.payload as { a?: number; b?: number } | null;
        if (typeof d?.a === "number" && typeof d?.b === "number") {
          if (pkt.isReplay) {
            applyReplayFlip2(d.a, d.b, pkt.event.fromSlot, pkt.event.nextTurn);
          } else {
            audioRef.current.flip();
            setFirst(d.a);
            firstRef.current = d.a;
            setSecond(d.b);
            secondRef.current = d.b;
            setBusy(true);
            resolvePairRef.current(d.a, d.b, pkt.event.fromSlot);
          }
        }
      }
    });
  }, [isOnline, reset, applyReplayFlip2, resetTurnTimer]);

  useEffect(() => {
    if (!isOnline || online.status !== "finished" || finished) return;
    if (online.winReason === "forfeit") {
      const winner = online.winnerSlot;
      if (typeof winner === "number") {
        if (isTeamMode) {
          if (slotToTeam(winner) === myTeam) setOppSurrendered(true);
          else setSurrendered(true);
        } else if (winner === mySlot) {
          setOppSurrendered(true);
        } else {
          setSurrendered(true);
        }
      }
    }
  }, [
    isOnline,
    online.status,
    online.winnerSlot,
    online.winReason,
    mySlot,
    myTeam,
    isTeamMode,
    slotToTeam,
    finished,
  ]);

  // Bot AI (offline 1v1 slot 1 OR offline 2v2 slots 1, 2, 3)
  useEffect(() => {
    if (isOnline || finished || countdown !== null || turnSlot === 0 || busy) return;
    const open = cardsRef.current.filter((c) => c.matchedBySlot === null);
    if (open.length < 2) return;

    const actorSlot = turnSlot;
    const thinkTimer = schedule(() => {
      setBusy(true);
      let pickA: number | null = null;
      let pickB: number | null = null;

      if (Math.random() < recallChance) {
        const byVal = new Map<string, number[]>();
        for (const c of open) {
          const seen = memoryRef.current.get(c.index);
          if (seen) {
            const list = byVal.get(seen) || [];
            list.push(c.index);
            byVal.set(seen, list);
          }
        }
        for (const list of byVal.values()) {
          if (list.length >= 2) {
            pickA = list[0];
            pickB = list[1];
            break;
          }
        }
      }

      if (pickA === null || pickB === null) {
        const shuffled = open.slice().sort(() => Math.random() - 0.5);
        pickA = shuffled[0].index;
        const valA = cardsRef.current[pickA].value;
        const rememberedMatch =
          Math.random() < recallChance
            ? shuffled.slice(1).find((c) => memoryRef.current.get(c.index) === valA)
            : undefined;
        pickB = rememberedMatch ? rememberedMatch.index : shuffled[1].index;
      }

      audioRef.current.flip();
      setFirst(pickA);
      firstRef.current = pickA;

      schedule(() => {
        audioRef.current.flip();
        setSecond(pickB!);
        secondRef.current = pickB!;
        resolvePairRef.current(pickA!, pickB!, actorSlot);
      }, 600);
    }, 640);

    return () => {
      window.clearTimeout(thinkTimer);
    };
  }, [isOnline, finished, countdown, turnSlot, busy, recallChance, schedule, totalMatchedPairs]);

  const seatViews = useMemo(() => {
    const buildOnlineSeat = (p: (typeof activePlayers)[number]): SeatView => ({
      slot: p.slot,
      name: p.name,
      photoUrl: p.photoUrl || null,
      frameId: p.frameId || null,
      bannerUrl:
        p.bannerUrl || (!online.isSpectator && p.slot === mySlot ? customBanner || null : null),
      isSelf: !online.isSpectator && p.slot === mySlot,
      score: scoresBySlot[p.slot] || 0,
      collected: collectedBySlot[p.slot] || [],
      active: !finished && turnSlot === p.slot,
      team: getTeamForSlot(p.slot, p.team ?? null),
    });

    if (!isOnline) {
      const selfSeat: SeatView = {
        slot: 0,
        name: playerName || "أنت",
        photoUrl: playerAvatar || null,
        frameId: playerFrameId || null,
        bannerUrl: customBanner || null,
        isSelf: true,
        score: scoresBySlot[0] || 0,
        collected: collectedBySlot[0] || [],
        active: !finished && turnSlot === 0,
        team: 0,
      };
      const bot1Seat: SeatView = {
        slot: 1,
        name: botName,
        photoUrl: botAvatar || null,
        frameId: null,
        bannerUrl: null,
        isBot: true,
        score: scoresBySlot[1] || 0,
        collected: collectedBySlot[1] || [],
        active: !finished && turnSlot === 1,
        team: 1,
      };

      if (botMode === "2vs2") {
        const allyBot: SeatView = {
          slot: 2,
          name: "Nova",
          photoUrl: null,
          frameId: null,
          bannerUrl: null,
          isBot: true,
          score: scoresBySlot[2] || 0,
          collected: collectedBySlot[2] || [],
          active: !finished && turnSlot === 2,
          team: 0,
        };
        const rivalBot2: SeatView = {
          slot: 3,
          name: "Max",
          photoUrl: null,
          frameId: null,
          bannerUrl: null,
          isBot: true,
          score: scoresBySlot[3] || 0,
          collected: collectedBySlot[3] || [],
          active: !finished && turnSlot === 3,
          team: 1,
        };
        return { top: [bot1Seat, rivalBot2], bottom: [selfSeat, allyBot] };
      }

      return { top: [bot1Seat], bottom: [selfSeat] };
    }

    if (isTeamMode) {
      const bottomTeam = online.isSpectator ? 0 : myTeam;
      const topTeam = bottomTeam === 0 ? 1 : 0;
      return {
        top: activePlayers
          .filter((p) => getTeamForSlot(p.slot, p.team ?? null) === topTeam)
          .map(buildOnlineSeat),
        bottom: activePlayers
          .filter((p) => getTeamForSlot(p.slot, p.team ?? null) === bottomTeam)
          .map(buildOnlineSeat),
      };
    }

    const anchorSlot = online.isSpectator ? activePlayers[0]?.slot ?? 0 : mySlot;
    const bottomPlayer = activePlayers.find((p) => p.slot === anchorSlot);
    const topPlayers = activePlayers.filter((p) => p.slot !== anchorSlot);
    return {
      top: topPlayers.map(buildOnlineSeat),
      bottom: bottomPlayer ? [buildOnlineSeat(bottomPlayer)] : [],
    };
  }, [
    isOnline,
    isTeamMode,
    botMode,
    activePlayers,
    online.isSpectator,
    mySlot,
    myTeam,
    customBanner,
    scoresBySlot,
    collectedBySlot,
    finished,
    turnSlot,
    playerName,
    playerAvatar,
    playerFrameId,
    botName,
    botAvatar,
  ]);

  const myScore = isTeamMode ? teamScores[myTeam] : scoresBySlot[mySlot] || 0;
  const oppScore = isTeamMode
    ? teamScores[myTeam === 0 ? 1 : 0]
    : isOnline
      ? activePlayers
          .filter((p) => p.slot !== mySlot)
          .reduce((max, p) => Math.max(max, scoresBySlot[p.slot] || 0), 0)
      : scoresBySlot[1] || 0;

  const outcome: "win" | "loss" | "draw" = useMemo(() => {
    if (oppSurrendered) return "win";
    if (surrendered) return "loss";
    if (myScore > oppScore) return "win";
    if (myScore < oppScore) return "loss";
    return "draw";
  }, [oppSurrendered, surrendered, myScore, oppScore]);

  const winnerSlotForServer: number | "draw" = useMemo(() => {
    if (isTeamMode) {
      if (teamScores[0] > teamScores[1])
        return activePlayers.find((p) => slotToTeam(p.slot) === 0)?.slot ?? 0;
      if (teamScores[1] > teamScores[0])
        return activePlayers.find((p) => slotToTeam(p.slot) === 1)?.slot ?? 1;
      return "draw";
    }
    const entries = (isOnline ? activePlayers.map((p) => p.slot) : [0, 1]).map((slot) => ({
      slot,
      score: scoresBySlot[slot] || 0,
    }));
    entries.sort((a, b) => b.score - a.score);
    if (entries.length >= 2 && entries[0].score === entries[1].score) return "draw";
    return entries[0]?.slot ?? 0;
  }, [isTeamMode, teamScores, activePlayers, slotToTeam, isOnline, scoresBySlot]);

  const surrenderStage: SurrenderStage =
    !surrendered && !oppSurrendered
      ? "none"
      : totalMatchedPairs >= 6
        ? "late"
        : totalMatchedPairs >= 3
          ? "mid"
          : "early";

  // Award reward once + play outcome chime + report finish to server
  useEffect(() => {
    if (!finished) return;
    if (!outcomePlayedRef.current) {
      outcomePlayedRef.current = true;
      if (outcome === "win") audioRef.current.win();
      else if (outcome === "loss") audioRef.current.loss();
    }
    if (!awardedRef.current && !online.isSpectator) {
      awardedRef.current = true;
      const earned = awardMatchResult(outcome, surrenderStage);
      if (earned > 0) setEarnedCoins(earned);
    }
    if (
      isOnline &&
      !online.isSpectator &&
      !surrendered &&
      !oppSurrendered &&
      !finishSentRef.current &&
      online.status === "playing"
    ) {
      finishSentRef.current = true;
      online.sendFinish(
        winnerSlotForServer,
        winnerSlotForServer === "draw" ? "draw" : "pairs_target"
      );
    }
  }, [
    finished,
    outcome,
    surrenderStage,
    awardMatchResult,
    isOnline,
    online,
    surrendered,
    oppSurrendered,
    winnerSlotForServer,
  ]);

  // Pairs collected strictly by THE VIEWER's own side (NEVER the winning rival's cards!)
  const myEndCollectedIcons = useMemo(() => {
    if (online.isSpectator) {
      return isTeamMode
        ? pairsLog.filter((e) => e.team === 0).map((e) => e.iconId)
        : [];
    }
    if (isTeamMode) {
      return pairsLog.filter((e) => e.team === myTeam).map((e) => e.iconId);
    }
    return pairsLog.filter((e) => e.slot === mySlot).map((e) => e.iconId);
  }, [online.isSpectator, isTeamMode, pairsLog, myTeam, mySlot]);

  const endPairSlots = useMemo(() => {
    const slotCount = Math.max(TARGET_WIN_PAIRS, myEndCollectedIcons.length);
    return Array.from({ length: slotCount }, (_, i) => myEndCollectedIcons[i] ?? null);
  }, [myEndCollectedIcons]);

  const oppLeader = isOnline
    ? [...activePlayers]
        .filter((p) => (isTeamMode ? slotToTeam(p.slot) !== myTeam : p.slot !== mySlot))
        .sort((a, b) => (scoresBySlot[b.slot] || 0) - (scoresBySlot[a.slot] || 0))[0]
    : null;
  const oppName = isTeamMode
    ? TEAM_PALETTES[myTeam === 0 ? 1 : 0].label
    : oppLeader?.name || botName;

  const endHeadline = outcome === "win" ? "فزت!" : outcome === "draw" ? "تعادل" : "خسرت";
  const endReason = useMemo(() => {
    if (oppSurrendered) return `استسلم ${oppName}!`;
    if (surrendered) return "اخترت الاستسلام";
    if (isTeamMode) {
      const winnerIdx = teamScores[0] >= teamScores[1] ? 0 : 1;
      if (outcome === "win") return `فريقكم جمع ${myScore} أزواج أولاً!`;
      if (outcome === "loss") return `${TEAM_PALETTES[winnerIdx].label} جمع ${oppScore} أزواج قبلكم`;
      return "تعادل الفريقان في عدد الأزواج";
    }
    if (outcome === "win") return `جمعت ${myScore} أزواج وتفوقت على ${oppName}`;
    if (outcome === "draw") return "تساوى عدد الأزواج بين اللاعبين";
    return `${oppName} جمع ${oppScore} أزواج قبلك`;
  }, [oppSurrendered, surrendered, oppName, isTeamMode, teamScores, outcome, myScore, oppScore]);

  const bottomTeamIdx = isTeamMode ? (online.isSpectator ? 0 : myTeam) : 0;
  const topTeamIdx = bottomTeamIdx === 0 ? 1 : 0;
  const turnOnTop = seatViews.top.some((s) => s.active);
  const turnPct = Math.max(
    0,
    Math.min(100, ((TURN_DURATION_MS - turnElapsedMs) / TURN_DURATION_MS) * 100)
  );
  const cdStyle = countdown !== null ? COUNTDOWN_STYLES[countdown] : null;
  const myRematchReady = Boolean(isOnline && online.me?.rematchReady);
  const oppRematchReady = Boolean(isOnline && online.opponent?.rematchReady);

  const bindStackRef = useCallback(
    (slot: number) => (el: HTMLDivElement | null) => {
      if (el) stackElsRef.current.set(slot, el);
      else stackElsRef.current.delete(slot);
    },
    []
  );

  // Ranked players for 3p FFA end screen
  const ffaRanked = useMemo(() => {
    if (!isFfa3) return [];
    return [...seatViews.bottom, ...seatViews.top].sort((a, b) => b.score - a.score);
  }, [isFfa3, seatViews]);

  return (
    <div
      dir="rtl"
      className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#2b0c3b] text-white"
    >
      {/* Full-bleed purple velvet felt background (bundled locally for Telegram Mini App) */}
      <img
        src={purpleFeltBg}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[#140420]/16"
      />

      {/* TOP OPEN ZONE — airy full-bleed height matching IMG_8339 and clearing Telegram header */}
      <div
        className={`relative z-20 flex w-full shrink-0 flex-col justify-end px-4 pb-3 pt-[calc(max(env(safe-area-inset-top,0px),calc(var(--tg-safe-area-inset-top,0px)+var(--tg-content-safe-area-inset-top,0px)))+14px)] transition-all duration-500 ${
          isTeamMode
            ? "min-h-[clamp(104px,16dvh,156px)]"
            : "min-h-[clamp(96px,18dvh,172px)]"
        } ${finished ? "pointer-events-none -translate-y-4 opacity-0" : "opacity-100"}`}
      >
        <div className="mx-auto flex w-full max-w-[500px] flex-col gap-1.5">
          {isTeamMode && (
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-black text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">
                {TEAM_PALETTES[topTeamIdx].label}
              </span>
              <span
                className="rounded-full px-2.5 py-0.5 text-[10px] font-black tabular-nums shadow-sm"
                style={{
                  backgroundColor: TEAM_PALETTES[topTeamIdx].chipBg,
                  color: TEAM_PALETTES[topTeamIdx].text,
                }}
              >
                {teamScores[topTeamIdx]}/{TARGET_WIN_PAIRS}
              </span>
            </div>
          )}

          <div
            className={`grid w-full items-center gap-2 ${
              seatViews.top.length >= 2 ? "grid-cols-2" : "grid-cols-1"
            }`}
          >
            {seatViews.top.map((seat) => (
              <PlayerPlate
                key={seat.slot}
                seat={seat}
                compact={seatViews.top.length >= 2}
                targetPairs={hasWinTarget ? (isTeamMode ? null : TARGET_WIN_PAIRS) : null}
                accentColor={isTeamMode ? TEAM_PALETTES[topTeamIdx].border : "#facc15"}
                stackRef={bindStackRef(seat.slot)}
              />
            ))}
          </div>
        </div>
      </div>

      {/* TOP YELLOW TURN PROGRESS BAR + CRISP WHITE DASHED STITCH LINE */}
      <div
        className={`relative z-10 w-full shrink-0 transition-opacity duration-300 ${
          finished ? "opacity-0" : "opacity-100"
        }`}
      >
        <div className="h-[5px] w-full bg-black/22">
          {turnOnTop && !finished && (
            <div
              className="h-full transition-[width,background-color] duration-150 ease-linear"
              style={{
                width: `${countdown !== null ? 100 : turnPct}%`,
                backgroundColor: turnPct < 22 ? "#ef4444" : "#facc15",
              }}
            />
          )}
        </div>
        <div className="w-full border-t-[2px] border-dashed border-white/70" />
      </div>

      {/* FULL-BLEED TALL CENTER MAT — fills vertical space cleanly with zero clipping like IMG_8339 */}
      <div
        className={`relative z-10 flex min-h-0 w-full flex-1 bg-[#12041f]/24 px-4 py-3 sm:px-5 sm:py-3.5 transition-opacity duration-300 ${
          finished ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <div className="mx-auto grid h-full w-full max-w-[500px] grid-cols-5 grid-rows-6 gap-2 sm:gap-2.5">
          {cards.map((card) => {
            const isMatched = card.matchedBySlot !== null;
            const isSelected = card.index === first || card.index === second;
            const showMatchGlow = isSelected && feedback === "match";
            const showMismatchGlow = isSelected && feedback === "mismatch";
            const flipped = isSelected && !isMatched;

            return (
              <div
                key={card.index}
                ref={(el) => {
                  if (el) cardElsRef.current.set(card.index, el);
                  else cardElsRef.current.delete(card.index);
                }}
                className="relative h-full w-full min-h-0 min-w-0"
              >
                {/* Persistent dashed outline footprint left behind matched cards */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 rounded-[11px] border-[1.75px] transition-opacity duration-300 ${
                    isMatched
                      ? "border-dashed border-white/30 bg-[#12041f]/22 opacity-100"
                      : "border-transparent opacity-0"
                  }`}
                />

                <button
                  type="button"
                  disabled={isMatched || isSelected || busy || countdown !== null || !isMyTurn}
                  onClick={() => handlePlayerFlip(card.index)}
                  aria-label={flipped ? "بطاقة مكشوفة" : "بطاقة مغلقة"}
                  className={`relative h-full w-full [perspective:900px] transition-opacity duration-150 focus:outline-none ${
                    isMatched
                      ? "pointer-events-none opacity-0"
                      : "cursor-pointer opacity-100 active:scale-[0.95]"
                  }`}
                >
                  <div
                    className={`relative h-full w-full rounded-[11px] transition-transform duration-[340ms] ease-[cubic-bezier(0.22,1,0.36,1)] [transform-style:preserve-3d] ${
                      flipped ? "[transform:rotateY(180deg)]" : ""
                    }`}
                  >
                    {/* Card Back (STRICT LOCAL ONLY) */}
                    <div
                      className={`absolute inset-0 z-10 overflow-hidden rounded-[11px] border-[2px] border-[#160624] bg-[#260b36] shadow-[0_3px_0_rgba(0,0,0,0.48)] [backface-visibility:hidden] [-webkit-backface-visibility:hidden] ${
                        flipped ? "pointer-events-none opacity-0" : "opacity-100"
                      }`}
                    >
                      <img
                        src={localCardBack.image}
                        alt=""
                        loading="eager"
                        decoding="sync"
                        draggable={false}
                        className="h-full w-full object-cover"
                      />
                      <div className="pointer-events-none absolute inset-[2.5px] rounded-[7px] border border-dashed border-white/25" />
                    </div>

                    {/* Card Front — NEVER rendered or visible until actually flipped */}
                    {flipped && (
                      <div
                        className={`absolute inset-0 z-20 flex items-center justify-center rounded-[11px] border-[2px] bg-white shadow-[0_3px_0_rgba(0,0,0,0.48)] transition-colors duration-200 [backface-visibility:hidden] [-webkit-backface-visibility:hidden] [transform:rotateY(180deg)] ${
                          showMatchGlow
                            ? "border-[#22c55e] bg-[#f0fdf4] shadow-[0_0_18px_rgba(34,197,94,0.92)]"
                            : showMismatchGlow
                              ? "border-[#fb7185] bg-[#fff1f2] shadow-[0_0_18px_rgba(251,113,133,0.88)]"
                              : "border-[#160624]"
                        }`}
                      >
                        <MemoryCardIcon id={card.value} />
                      </div>
                    )}
                  </div>
                </button>
              </div>
            );
          })}
        </div>

        {/* Colorful 3 -> 2 -> 1 Start Countdown Overlay */}
        {countdown !== null && cdStyle && !finished && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
            <div
              key={countdown}
              className="animate-countdown-pop flex h-44 w-44 items-center justify-center rounded-full"
              style={{ background: cdStyle.halo }}
            >
              <span
                className="select-none text-[112px] font-black leading-none tabular-nums"
                style={{
                  color: cdStyle.color,
                  textShadow: cdStyle.shadow,
                }}
              >
                {countdown}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM CRISP WHITE DASHED STITCH LINE + TURN PROGRESS BAR */}
      <div
        className={`relative z-10 w-full shrink-0 transition-opacity duration-300 ${
          finished ? "opacity-0" : "opacity-100"
        }`}
      >
        <div className="w-full border-t-[2px] border-dashed border-white/70" />
        <div className="h-[5px] w-full bg-black/22">
          {!turnOnTop && !finished && (
            <div
              className="h-full transition-[width,background-color] duration-150 ease-linear"
              style={{
                width: `${countdown !== null ? 100 : turnPct}%`,
                backgroundColor: turnPct < 22 ? "#ef4444" : "#facc15",
              }}
            />
          )}
        </div>
      </div>

      {/* BOTTOM OPEN ZONE — balanced height with Telegram safe-area & online chat clearance */}
      <div
        className={`relative z-20 flex w-full shrink-0 flex-col justify-center px-4 pt-2.5 transition-all duration-500 ${
          isOnline
            ? "min-h-[clamp(108px,14dvh,136px)] pb-[max(4rem,calc(env(safe-area-inset-bottom,0px)+3.75rem))]"
            : "min-h-[clamp(80px,12dvh,118px)] pb-[max(1.25rem,env(safe-area-inset-bottom,0px))]"
        } ${finished ? "pointer-events-none translate-y-4 opacity-0" : "opacity-100"}`}
      >
        <div className="mx-auto flex w-full max-w-[500px] flex-col gap-1.5">
          {isTeamMode && (
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-black text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">
                {TEAM_PALETTES[bottomTeamIdx].label}
                {!online.isSpectator ? " · فريقك" : ""}
              </span>
              <span
                className="rounded-full px-2.5 py-0.5 text-[10px] font-black tabular-nums shadow-sm"
                style={{
                  backgroundColor: TEAM_PALETTES[bottomTeamIdx].chipBg,
                  color: TEAM_PALETTES[bottomTeamIdx].text,
                }}
              >
                {teamScores[bottomTeamIdx]}/{TARGET_WIN_PAIRS}
              </span>
            </div>
          )}

          {isTeamMode ? (
            <div className="flex flex-col gap-2">
              <div className="grid w-full grid-cols-2 items-center gap-2">
                {seatViews.bottom.map((seat) => (
                  <PlayerPlate
                    key={seat.slot}
                    seat={seat}
                    compact
                    targetPairs={null}
                    accentColor={TEAM_PALETTES[bottomTeamIdx].border}
                    stackRef={bindStackRef(seat.slot)}
                  />
                ))}
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  aria-label={muted ? "تشغيل الصوت" : "كتم الصوت"}
                  onClick={toggleMute}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#0d141a] text-white shadow-md transition active:scale-95"
                >
                  {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                {!online.isSpectator && (
                  <button
                    type="button"
                    aria-label="خروج"
                    onClick={() => setConfirmSurrender(true)}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#0d141a] text-white shadow-md transition active:scale-95"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex w-full items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                {seatViews.bottom.map((seat) => (
                  <PlayerPlate
                    key={seat.slot}
                    seat={seat}
                    compact={false}
                    targetPairs={hasWinTarget ? TARGET_WIN_PAIRS : null}
                    accentColor="#facc15"
                    stackRef={bindStackRef(seat.slot)}
                  />
                ))}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  aria-label={muted ? "تشغيل الصوت" : "كتم الصوت"}
                  onClick={toggleMute}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#0d141a] text-white shadow-md transition hover:bg-[#1a2733] active:scale-95"
                >
                  {muted ? <VolumeX className="h-[18px] w-[18px]" /> : <Volume2 className="h-[18px] w-[18px]" />}
                </button>
                {!online.isSpectator && (
                  <button
                    type="button"
                    aria-label="خروج"
                    onClick={() => setConfirmSurrender(true)}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#0d141a] text-white shadow-md transition hover:bg-[#1a2733] active:scale-95"
                  >
                    <LogOut className="h-[18px] w-[18px]" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Smooth Flying Matched Card Clones (arc gracefully onto winner's mini card stack!) */}
      {flyingCards.map((fc) => (
        <div
          key={fc.id}
          aria-hidden="true"
          className="pointer-events-none fixed z-50 flex items-center justify-center rounded-[11px] border-[2px] border-[#22c55e] bg-white shadow-[0_10px_24px_rgba(0,0,0,0.45)]"
          style={{
            left: `${fc.startX}px`,
            top: `${fc.startY}px`,
            width: `${fc.width}px`,
            height: `${fc.height}px`,
            transform: fc.active
              ? `translate3d(${fc.dx}px, ${fc.dy}px, 0) scale(0.46) rotate(${fc.endRotate}deg)`
              : "translate3d(0, 0, 0) scale(1.06) rotate(0deg)",
            opacity: fc.active ? 0.92 : 1,
            transition: `transform ${FLY_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${FLY_DURATION_MS}ms ease-in`,
          }}
        >
          <MemoryCardIcon id={fc.iconId} />
        </div>
      ))}

      {/* Custom Purple Velvet End-of-Match Screen (matches 5FDB76E1 — shows EACH viewer's OWN/TEAM collected pairs!) */}
      {finished && (
        <div
          dir="rtl"
          className="absolute inset-0 z-40 flex flex-col items-center justify-center px-6 py-8 text-white animate-in fade-in duration-300"
        >
          <div className="flex w-full max-w-[390px] flex-col items-center gap-6">
            {/* Viewer's OWN / OWN TEAM collected pairs grid (2 rows x 4 cols = 8 slots) */}
            <div className="grid grid-cols-4 place-items-center gap-x-4 gap-y-3">
              {endPairSlots.map((iconId, i) => (
                <EndPairSlot
                  key={`${i}-${iconId ?? "back"}`}
                  iconId={iconId}
                  cardBackImage={localCardBack.image}
                />
              ))}
            </div>

            {/* Outcome headline & reason */}
            <div className="flex flex-col items-center text-center">
              <h2 className="text-[36px] font-black leading-none tracking-tight text-white drop-shadow-[0_3px_12px_rgba(0,0,0,0.55)]">
                {endHeadline}
              </h2>
              <p className="mt-2 text-[14px] font-bold text-[#f3e8ff] drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)]">
                {endReason}
              </p>
              {earnedCoins > 0 && (
                <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#facc15]/55 bg-[#200a36]/80 px-3 py-1 text-xs font-black text-[#fde047] shadow-md">
                  <Coins className="h-3.5 w-3.5" />
                  <span className="tabular-nums">+{earnedCoins} عملة</span>
                </div>
              )}
            </div>

            {/* Teams / Players Comparison Row with Golden Crown above Winner */}
            {isTeamMode ? (
              <div className="flex w-full items-stretch justify-between gap-2">
                {[bottomTeamIdx, topTeamIdx].map((teamIdx, pos) => {
                  const members = pos === 0 ? seatViews.bottom : seatViews.top;
                  const score = teamScores[teamIdx];
                  const isWinningTeam =
                    score > teamScores[teamIdx === 0 ? 1 : 0] ||
                    (oppSurrendered && teamIdx === myTeam) ||
                    (surrendered && teamIdx !== myTeam);

                  return (
                    <div key={teamIdx} className="contents">
                      {pos === 1 && (
                        <div className="flex flex-col items-center justify-center px-1">
                          <span className="h-10 w-[1.5px] bg-gradient-to-b from-transparent via-white/45 to-white/45" />
                          <span className="my-1.5 text-[15px] font-black tracking-wide text-white drop-shadow">
                            VS
                          </span>
                          <span className="h-10 w-[1.5px] bg-gradient-to-t from-transparent via-white/45 to-white/45" />
                        </div>
                      )}

                      <div className="flex min-w-0 flex-1 flex-col items-center">
                        <div className="relative flex flex-col items-center pb-2">
                          {isWinningTeam && (
                            <Crown className="absolute -top-5 h-6 w-6 fill-[#facc15] text-[#f59e0b] drop-shadow-[0_2px_8px_rgba(250,204,21,0.85)]" />
                          )}
                          <span
                            className={`text-[13px] font-black drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)] ${
                              isWinningTeam ? "text-[#fde047]" : "text-white"
                            }`}
                          >
                            {TEAM_PALETTES[teamIdx].label}
                          </span>
                        </div>

                        <div className="flex items-start justify-center gap-2.5">
                          {members.map((m) => (
                            <div key={m.slot} className="flex w-[64px] flex-col items-center gap-1.5">
                              <div
                                className="rounded-full"
                                style={{
                                  boxShadow: isWinningTeam
                                    ? "0 0 18px rgba(250,204,21,0.68)"
                                    : "0 4px 12px rgba(0,0,0,0.45)",
                                }}
                              >
                                <PlayerAvatar
                                  name={m.name}
                                  photoUrl={m.photoUrl}
                                  frameId={m.frameId}
                                  isBot={m.isBot}
                                  size="md"
                                  className="!h-[56px] !w-[56px]"
                                />
                              </div>
                              <span className="w-full truncate text-center text-[11px] font-extrabold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">
                                {m.isSelf ? "أنت" : truncateName(m.name, 8)}
                              </span>
                            </div>
                          ))}
                        </div>

                        <span
                          className={`mt-2 text-[22px] font-black leading-none tabular-nums drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)] ${
                            isWinningTeam ? "text-[#fde047]" : "text-white"
                          }`}
                        >
                          {score}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : isFfa3 ? (
              <div className="flex w-full items-end justify-center gap-4">
                {ffaRanked.map((p, rank) => {
                  const isWinner = rank === 0 && p.score > (ffaRanked[1]?.score ?? -1);
                  return (
                    <div key={p.slot} className="flex w-[84px] flex-col items-center gap-1.5">
                      <div className="relative">
                        {isWinner && (
                          <Crown className="absolute -top-5 left-1/2 h-6 w-6 -translate-x-1/2 fill-[#facc15] text-[#f59e0b] drop-shadow-[0_2px_8px_rgba(250,204,21,0.85)]" />
                        )}
                        <div
                          className="rounded-full"
                          style={{
                            boxShadow: isWinner
                              ? "0 0 18px rgba(250,204,21,0.68)"
                              : "0 4px 12px rgba(0,0,0,0.45)",
                          }}
                        >
                          <PlayerAvatar
                            name={p.name}
                            photoUrl={p.photoUrl}
                            frameId={p.frameId}
                            isBot={p.isBot}
                            size="md"
                            className="!h-[58px] !w-[58px]"
                          />
                        </div>
                      </div>
                      <span className="w-full truncate text-center text-[11px] font-extrabold text-white">
                        {p.isSelf ? "أنت" : truncateName(p.name, 9)}
                      </span>
                      <span
                        className={`text-[20px] font-black leading-none tabular-nums ${
                          isWinner ? "text-[#fde047]" : "text-white"
                        }`}
                      >
                        {p.score}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex w-full items-center justify-center gap-6">
                {[seatViews.bottom[0], seatViews.top[0]].filter(Boolean).map((p, idx) => {
                  const isWinner =
                    (idx === 0 && outcome === "win") || (idx === 1 && outcome === "loss");
                  return (
                    <div key={p.slot} className="contents">
                      {idx === 1 && (
                        <div className="flex flex-col items-center justify-center">
                          <span className="h-8 w-[1.5px] bg-gradient-to-b from-transparent via-white/45 to-white/45" />
                          <span className="my-1.5 text-[15px] font-black text-white">VS</span>
                          <span className="h-8 w-[1.5px] bg-gradient-to-t from-transparent via-white/45 to-white/45" />
                        </div>
                      )}
                      <div className="flex w-[108px] flex-col items-center gap-2">
                        <div className="relative">
                          {isWinner && (
                            <Crown className="absolute -top-6 left-1/2 h-7 w-7 -translate-x-1/2 fill-[#facc15] text-[#f59e0b] drop-shadow-[0_2px_10px_rgba(250,204,21,0.85)]" />
                          )}
                          <div
                            className="rounded-full"
                            style={{
                              boxShadow: isWinner
                                ? "0 0 22px rgba(250,204,21,0.72)"
                                : "0 4px 14px rgba(0,0,0,0.45)",
                            }}
                          >
                            <PlayerAvatar
                              name={p.name}
                              photoUrl={p.photoUrl}
                              frameId={p.frameId}
                              isBot={p.isBot}
                              size="lg"
                              className="!h-[68px] !w-[68px]"
                            />
                          </div>
                        </div>
                        <span className="max-w-full truncate text-[13px] font-extrabold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]">
                          {p.isSelf ? "أنت" : p.name}
                        </span>
                        <span
                          className={`text-[24px] font-black leading-none tabular-nums drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)] ${
                            isWinner ? "text-[#fde047]" : "text-white"
                          }`}
                        >
                          {p.score}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Bottom twin buttons matching all other games: left dark (اغلاق), right golden oak (العب مرة اخرى) */}
            <div className="mt-2 grid w-full max-w-[460px] grid-cols-2 gap-3" dir="ltr">
              <button
                type="button"
                onClick={onExit}
                className="loki-wood-btn-dark h-[52px] cursor-pointer rounded-[14px] text-[15px] font-black transition active:scale-95"
              >
                اغلاق
              </button>
              <button
                type="button"
                disabled={myRematchReady}
                onClick={() => {
                  if (isOnline && !online.isSpectator) online.requestRematch();
                  else reset();
                }}
                className="loki-wood-btn-gold h-[52px] cursor-pointer rounded-[14px] text-[15px] font-black transition disabled:opacity-65 active:scale-95"
              >
                {myRematchReady
                  ? "بانتظار خصمك..."
                  : oppRematchReady
                    ? "وافق على الإعادة!"
                    : "العب مرة اخرى"}
              </button>
            </div>
          </div>
        </div>
      )}

      <SurrenderConfirmModal
        open={confirmSurrender}
        onCancel={() => setConfirmSurrender(false)}
        onConfirm={() => {
          setConfirmSurrender(false);
          setSurrendered(true);
          if (isOnline) online.forfeit();
        }}
      />
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Flag, RotateCcw } from "lucide-react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useGameReward } from "../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../miniapp/PlayerAvatar";
import { PlayerBannerBg } from "../../miniapp/PlayerBannerBg";
import { createSeededRng, seededShuffle } from "../../miniapp/seededRng";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";

type Difficulty = "سهل" | "متوسط" | "صعب";

const SLOT_COLORS = [
  { border: "#dfb26b", bg: "rgba(223,178,107,0.26)", text: "#f7d996" },
  { border: "#e06252", bg: "rgba(224,98,82,0.26)", text: "#ff9b8e" },
  { border: "#48b89f", bg: "rgba(72,184,159,0.26)", text: "#7ee8cf" },
  { border: "#8f7ef6", bg: "rgba(143,126,246,0.26)", text: "#c4baff" },
];

interface ShapeDef {
  id: string;
  color: string;
}

const SHAPE_DECK: ShapeDef[] = [
  { id: "circle", color: "#f59e0b" },
  { id: "square", color: "#3b82f6" },
  { id: "triangle", color: "#10b981" },
  { id: "diamond", color: "#ec4899" },
  { id: "star", color: "#facc15" },
  { id: "hexagon", color: "#8b5cf6" },
  { id: "heart", color: "#ef4444" },
  { id: "cross", color: "#06b6d4" },
  { id: "crescent", color: "#c084fc" },
  { id: "ring", color: "#fb7185" },
  { id: "pentagon", color: "#34d399" },
  { id: "bolt", color: "#fde047" },
  { id: "shield", color: "#60a5fa" },
  { id: "drop", color: "#38bdf8" },
  { id: "bowtie", color: "#f97316" },
  { id: "crown", color: "#fbbf24" },
];

function ShapeGlyph({ id, color }: { id: string; color: string }) {
  return (
    <svg viewBox="0 0 40 40" className="h-[68%] w-[68%] drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">
      {id === "circle" && <circle cx="20" cy="20" r="13" fill={color} />}
      {id === "square" && <rect x="8" y="8" width="24" height="24" rx="5" fill={color} />}
      {id === "triangle" && <polygon points="20,6 34,32 6,32" fill={color} />}
      {id === "diamond" && <polygon points="20,5 34,20 20,35 6,20" fill={color} />}
      {id === "star" && (
        <polygon
          points="20,4 24.8,14 35.6,15.3 27.6,22.8 29.7,33.6 20,28.3 10.3,33.6 12.4,22.8 4.4,15.3 15.2,14"
          fill={color}
        />
      )}
      {id === "hexagon" && <polygon points="20,5 33,12.5 33,27.5 20,35 7,27.5 7,12.5" fill={color} />}
      {id === "heart" && (
        <path
          d="M20 34 C10 27 5 21 5 14.5 C5 10 8.5 7 12.8 7 C15.8 7 18.4 8.7 20 11.2 C21.6 8.7 24.2 7 27.2 7 C31.5 7 35 10 35 14.5 C35 21 30 27 20 34 Z"
          fill={color}
        />
      )}
      {id === "cross" && (
        <path d="M15 6 H25 V15 H34 V25 H25 V34 H15 V25 H6 V15 H15 Z" fill={color} />
      )}
      {id === "crescent" && (
        <path
          d="M26 7 A13.5 13.5 0 1 0 33 27 A11 11 0 1 1 26 7 Z"
          fill={color}
        />
      )}
      {id === "ring" && (
        <circle cx="20" cy="20" r="11" fill="none" stroke={color} strokeWidth="6" />
      )}
      {id === "pentagon" && <polygon points="20,5 34,15.5 28.5,33 11.5,33 6,15.5" fill={color} />}
      {id === "bolt" && <polygon points="23,4 9,22 19,22 17,36 31,18 21,18" fill={color} />}
      {id === "shield" && (
        <path d="M20 5 L33 10 V20 C33 28 26.5 33.5 20 36 C13.5 33.5 7 28 7 20 V10 Z" fill={color} />
      )}
      {id === "drop" && (
        <path d="M20 5 C20 5 31 18 31 25 A11 11 0 0 1 9 25 C9 18 20 5 20 5 Z" fill={color} />
      )}
      {id === "bowtie" && (
        <path d="M5 10 L20 20 L5 30 Z M35 10 L20 20 L35 30 Z" fill={color} />
      )}
      {id === "crown" && (
        <path d="M5 30 L8 12 L15 20 L20 9 L25 20 L32 12 L35 30 Z" fill={color} />
      )}
    </svg>
  );
}

interface CardItem {
  index: number;
  value: string;
  color: string;
  matchedBySlot: number | null;
}

function createDeck(pairs: number, seed?: number): CardItem[] {
  const rng = seed ? createSeededRng(seed) : Math.random;
  const chosen = seededShuffle(SHAPE_DECK, rng).slice(0, pairs);
  const doubled = seededShuffle([...chosen, ...chosen], rng);
  return doubled.map((s, index) => ({
    index,
    value: s.id,
    color: s.color,
    matchedBySlot: null,
  }));
}

interface MemoryMatchGameProps {
  difficulty: Difficulty;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName?: string;
  botAvatar?: string | null;
  onExit: () => void;
}

export function MemoryMatchGame({
  difficulty,
  playerName,
  playerAvatar,
  playerFrameId,
  botName = "𝒍𝒐𝒌𝒊",
  botAvatar,
  onExit,
}: MemoryMatchGameProps) {
  const { customBanner } = useGameReward();
  const online = useOnlineMatch();
  const isOnline = online.isOnline;

  const activePlayers = useMemo(() => {
    if (!isOnline) return [];
    return online.players
      .map((p, idx) => (p ? { ...p, slot: idx } : null))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [isOnline, online.players]);

  const playerCount = isOnline ? Math.max(2, activePlayers.length) : 2;
  const mySlot = isOnline ? online.myIndex : 0;

  // Scale board size with player count: 2 -> 8 pairs (16), 3 -> 10 pairs (20), 4 -> 12 pairs (24).
  const pairs = isOnline
    ? playerCount >= 4
      ? 12
      : playerCount === 3
        ? 10
        : 8
    : difficulty === "سهل"
      ? 8
      : 10;
  const cols = pairs === 12 ? 6 : pairs === 10 ? 5 : 4;

  const [seedBase, setSeedBase] = useState(() => (isOnline ? online.seed : 0));
  const [cards, setCards] = useState<CardItem[]>(() =>
    createDeck(pairs, isOnline ? online.seed : undefined)
  );
  const [first, setFirst] = useState<number | null>(null);
  const [second, setSecond] = useState<number | null>(null);
  const [turnSlot, setTurnSlot] = useState<number>(() =>
    isOnline ? online.turnIndex : 0
  );
  const [scoresBySlot, setScoresBySlot] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);
  const [surrendered, setSurrendered] = useState(false);
  const [oppSurrendered, setOppSurrendered] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const memoryRef = useRef<Map<number, string>>(new Map());

  const finished =
    surrendered || oppSurrendered || cards.every((c) => c.matchedBySlot !== null);
  const recallChance =
    difficulty === "سهل" ? 0.25 : difficulty === "متوسط" ? 0.55 : 0.9;

  const getNextSlot = useCallback(
    (curr: number): number => {
      if (!isOnline) return curr === 0 ? 1 : 0;
      const slots = activePlayers.map((p) => p.slot).sort((a, b) => a - b);
      if (slots.length < 2) return curr;
      const pos = slots.indexOf(curr);
      return slots[(pos + 1) % slots.length];
    },
    [isOnline, activePlayers]
  );

  const reset = useCallback(
    (nextSeed?: number, nextTurn?: number) => {
      const s = isOnline ? (nextSeed ?? online.seed) : 0;
      setSeedBase(s);
      setCards(createDeck(pairs, isOnline ? s : undefined));
      setFirst(null);
      setSecond(null);
      setTurnSlot(typeof nextTurn === "number" ? nextTurn : 0);
      setScoresBySlot({});
      setBusy(false);
      setSurrendered(false);
      setOppSurrendered(false);
      setConfirmSurrender(false);
      memoryRef.current.clear();
    },
    [pairs, isOnline, online.seed]
  );

  // Sync deck when seed or player count arrives from server before first move.
  useEffect(() => {
    if (!isOnline) return;
    const noMatches = cards.every((c) => c.matchedBySlot === null);
    if (noMatches && first === null && second === null && (online.seed !== seedBase || cards.length !== pairs * 2)) {
      setSeedBase(online.seed);
      setCards(createDeck(pairs, online.seed));
      setTurnSlot(online.turnIndex);
    }
  }, [isOnline, online.seed, online.turnIndex, seedBase, pairs, cards, first, second]);

  const resolvePair = useCallback(
    (a: number, b: number, actorSlot: number) => {
      const ca = cards[a];
      const cb = cards[b];
      if (!ca || !cb) return;
      memoryRef.current.set(a, ca.value);
      memoryRef.current.set(b, cb.value);

      if (ca.value === cb.value) {
        window.setTimeout(() => {
          setCards((prev) =>
            prev.map((c) =>
              c.index === a || c.index === b ? { ...c, matchedBySlot: actorSlot } : c
            )
          );
          setScoresBySlot((prev) => ({
            ...prev,
            [actorSlot]: (prev[actorSlot] || 0) + 1,
          }));
          setFirst(null);
          setSecond(null);
          setBusy(false);
        }, 520);
      } else {
        window.setTimeout(() => {
          setFirst(null);
          setSecond(null);
          setTurnSlot(getNextSlot(actorSlot));
          setBusy(false);
        }, 900);
      }
    },
    [cards, getNextSlot]
  );

  const resolvePairRef = useRef(resolvePair);
  resolvePairRef.current = resolvePair;
  const onlineRef = useRef(online);
  onlineRef.current = online;

  const isMyTurn = !online.isSpectator && turnSlot === mySlot;

  const handlePlayerFlip = (idx: number) => {
    if (finished || busy || !isMyTurn) return;
    if (cards[idx].matchedBySlot !== null || idx === first || idx === second) return;
    if (first === null) {
      setFirst(idx);
      memoryRef.current.set(idx, cards[idx].value);
      if (isOnline) online.sendMove("flip1", { idx });
    } else if (second === null) {
      setSecond(idx);
      setBusy(true);
      if (isOnline) {
        const isMatch = cards[first].value === cards[idx].value;
        const nextTurn = isMatch ? mySlot : getNextSlot(mySlot);
        online.sendMove("flip2", { a: first, b: idx }, { nextTurn });
      }
      resolvePair(first, idx, mySlot);
    }
  };

  useEffect(() => {
    if (!isOnline) return;
    return onlineRef.current.subscribe((pkt) => {
      if (pkt.type === "rematch_start") {
        reset(pkt.seed, pkt.turn);
        return;
      }
      if (pkt.type === "event" && pkt.event.kind === "flip1") {
        if (!pkt.isReplay && pkt.event.fromSlot === onlineRef.current.myIndex) return;
        const d = pkt.event.payload as { idx?: number } | null;
        if (typeof d?.idx === "number") setFirst(d.idx);
        return;
      }
      if (pkt.type === "event" && pkt.event.kind === "flip2") {
        if (!pkt.isReplay && pkt.event.fromSlot === onlineRef.current.myIndex) return;
        const d = pkt.event.payload as { a?: number; b?: number } | null;
        if (typeof d?.a === "number" && typeof d?.b === "number") {
          setFirst(d.a);
          setSecond(d.b);
          setBusy(true);
          resolvePairRef.current(d.a, d.b, pkt.event.fromSlot);
        }
      }
    });
  }, [isOnline, reset]);

  useEffect(() => {
    if (!isOnline || online.status !== "finished" || finished) return;
    if (online.winReason === "forfeit") {
      if (online.winnerSlot === mySlot) setOppSurrendered(true);
      else setSurrendered(true);
    }
  }, [isOnline, online.status, online.winnerSlot, online.winReason, mySlot, finished]);

  // Bot turn (offline only)
  useEffect(() => {
    if (isOnline || finished || turnSlot !== 1 || busy) return;
    const open = cards.filter((c) => c.matchedBySlot === null);
    if (open.length < 2) return;

    const timer = window.setTimeout(() => {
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
        const valA = cards[pickA].value;
        const rememberedMatch =
          Math.random() < recallChance
            ? shuffled.slice(1).find((c) => memoryRef.current.get(c.index) === valA)
            : undefined;
        pickB = rememberedMatch ? rememberedMatch.index : shuffled[1].index;
      }

      setFirst(pickA);
      window.setTimeout(() => {
        setSecond(pickB!);
        resolvePair(pickA!, pickB!, 1);
      }, 600);
    }, 680);

    return () => window.clearTimeout(timer);
  }, [isOnline, finished, turnSlot, busy, cards, recallChance, resolvePair]);

  const myScore = scoresBySlot[mySlot] || 0;
  const oppScore = isOnline
    ? activePlayers
        .filter((p) => p.slot !== mySlot)
        .reduce((max, p) => Math.max(max, scoresBySlot[p.slot] || 0), 0)
    : scoresBySlot[1] || 0;

  const currentActorName = isOnline
    ? activePlayers.find((p) => p.slot === turnSlot)?.name || "لاعب"
    : botName;
  const oppLeader = isOnline
    ? [...activePlayers]
        .filter((p) => p.slot !== mySlot)
        .sort((a, b) => (scoresBySlot[b.slot] || 0) - (scoresBySlot[a.slot] || 0))[0]
    : null;
  const oppName = oppLeader?.name || botName;
  const oppAvatar = oppLeader?.photoUrl || botAvatar;
  const oppFrameId = oppLeader?.frameId || null;

  const outcome: "win" | "loss" | "draw" = oppSurrendered
    ? "win"
    : surrendered
      ? "loss"
      : myScore > oppScore
        ? "win"
        : myScore < oppScore
          ? "loss"
          : "draw";

  return (
    <div
      className="loki-wood-bg dark relative flex h-dvh flex-col items-center justify-center overflow-hidden px-3 text-[#f6ead7]"
      dir="rtl"
    >
      <div
        className={`absolute left-1/2 top-3 z-20 w-[calc(100%-1.5rem)] max-w-[430px] -translate-x-1/2 space-y-2 transition-all duration-500 ${
          finished ? "pointer-events-none -translate-y-4 opacity-0" : "opacity-100"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setConfirmSurrender(true)}
            className="loki-wood-btn-dark flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold active:scale-95"
          >
            <Flag className="h-3.5 w-3.5 text-[#d7ab71]" />
            <span>استسلام</span>
          </button>
          <span className="rounded-full border border-[#c99c62]/40 bg-[#2f1e12]/90 px-3 py-1 text-[11px] font-extrabold text-[#f2d4a3] tabular-nums">
            {isOnline ? `${playerCount} لاعبين · ${pairs * 2} بطاقة` : difficulty}
          </span>
        </div>

        <div
          className={`grid gap-1.5 ${
            playerCount >= 4 ? "grid-cols-2" : playerCount === 3 ? "grid-cols-3" : "grid-cols-2"
          }`}
        >
          {isOnline ? (
            activePlayers.map((p) => {
              const palette = SLOT_COLORS[p.slot % SLOT_COLORS.length];
              const isActive = turnSlot === p.slot && !finished;
              const pBanner =
                p.bannerUrl ||
                (!online.isSpectator && p.slot === online.myIndex ? customBanner : null);
              return (
                <div
                  key={p.slot}
                  style={{
                    borderColor: isActive ? palette.border : "rgba(107,71,43,0.65)",
                    backgroundColor: isActive ? palette.bg : "rgba(47,30,18,0.9)",
                  }}
                  className="relative flex min-w-0 items-center justify-between gap-1.5 overflow-hidden rounded-xl border px-2 py-1.5 transition"
                >
                  <PlayerBannerBg src={pBanner} className="opacity-100" overlayClassName="bg-[#1a0f08]/58" />
                  <div className="relative z-10 flex min-w-0 items-center gap-1.5">
                    <PlayerAvatar
                      name={p.name}
                      photoUrl={p.photoUrl}
                      frameId={p.frameId}
                      size="xs"
                      className="!h-6 !w-6"
                    />
                    <span className="truncate text-[10px] font-extrabold drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{p.name}</span>
                  </div>
                  <span
                    className="relative z-10 shrink-0 text-sm font-black tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]"
                    style={{ color: palette.text }}
                  >
                    {scoresBySlot[p.slot] || 0}
                  </span>
                </div>
              );
            })
          ) : (
            <>
              <div
                className={`relative flex min-w-0 items-center justify-between gap-1.5 overflow-hidden rounded-xl border px-2 py-1.5 transition ${
                  turnSlot === 0 && !finished
                    ? "border-[#d7ab71] bg-[#4b311d]/90"
                    : "border-[#6b472b]/65 bg-[#2f1e12]/90"
                }`}
              >
                <PlayerBannerBg src={customBanner} className="opacity-100" overlayClassName="bg-[#1a0f08]/58" />
                <div className="relative z-10 flex min-w-0 items-center gap-1.5">
                  <PlayerAvatar name={playerName} photoUrl={playerAvatar} frameId={playerFrameId} size="xs" />
                  <span className="truncate text-[11px] font-extrabold drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{playerName || "انت"}</span>
                </div>
                <span className="relative z-10 shrink-0 text-sm font-black text-[#f2cb8b] tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{scoresBySlot[0] || 0}</span>
              </div>

              <div
                className={`flex min-w-0 items-center justify-between gap-1.5 rounded-xl border px-2 py-1.5 transition ${
                  turnSlot === 1 && !finished
                    ? "border-[#d4503f] bg-[#462119]/90"
                    : "border-[#6b472b]/65 bg-[#2f1e12]/90"
                }`}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <PlayerAvatar name={botName} photoUrl={botAvatar} isBot size="xs" />
                  <span className="truncate text-[11px] font-extrabold">{botName}</span>
                </div>
                <span className="shrink-0 text-sm font-black text-[#eb7f70] tabular-nums">{scoresBySlot[1] || 0}</span>
              </div>
            </>
          )}
        </div>
      </div>

      <div
        className="relative z-10 mt-10 w-full max-w-md space-y-2.5 origin-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          transform: finished ? "translateY(-22vh) scale(0.58)" : "translateY(0) scale(1)",
        }}
      >
        <p
          className={`text-center text-sm font-extrabold text-[#f2d4a3] transition-opacity duration-300 ${
            finished ? "opacity-0" : "opacity-100"
          }`}
        >
          {isMyTurn ? "دورك — اختر بطاقتين متطابقتين" : `${currentActorName} يختار...`}
        </p>

        <div
          className="loki-wood-board-frame grid gap-1.5 rounded-[26px] p-2.5"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {cards.map((card) => {
            const revealed =
              card.matchedBySlot !== null || card.index === first || card.index === second;
            const ownerPalette =
              card.matchedBySlot !== null
                ? SLOT_COLORS[card.matchedBySlot % SLOT_COLORS.length]
                : null;
            return (
              <button
                key={card.index}
                type="button"
                disabled={revealed || busy || !isMyTurn}
                onClick={() => handlePlayerFlip(card.index)}
                style={
                  ownerPalette
                    ? { borderColor: ownerPalette.border, backgroundColor: ownerPalette.bg }
                    : undefined
                }
                className={`flex aspect-square cursor-pointer items-center justify-center rounded-xl border transition active:scale-90 ${
                  ownerPalette
                    ? "shadow-inner"
                    : revealed
                      ? "border-[#e5be79]/75 bg-[#5b3b23]"
                      : "border-[#6b472b]/80 bg-[#3a2517] hover:bg-[#4b311d] shadow-[inset_0_1px_0_rgba(255,228,192,0.12)]"
                }`}
              >
                {revealed ? (
                  <ShapeGlyph id={card.value} color={card.color} />
                ) : (
                  <span className="h-3.5 w-3.5 rotate-45 rounded-[3px] border border-[#d7ab71]/55 bg-[#d7ab71]/20" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={() => (isOnline ? online.requestRematch() : reset())}
        className={`loki-wood-btn-dark absolute bottom-6 z-20 flex w-[calc(100%-2rem)] max-w-md cursor-pointer items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold transition active:scale-[0.985] ${
          finished || isOnline ? "pointer-events-none translate-y-4 opacity-0" : "opacity-100"
        }`}
      >
        <RotateCcw className="h-4 w-4 text-[#d7ab71]" />
        <span>جولة جديدة</span>
      </button>

      <SurrenderConfirmModal
        open={confirmSurrender}
        onCancel={() => setConfirmSurrender(false)}
        onConfirm={() => {
          setConfirmSurrender(false);
          setSurrendered(true);
          if (isOnline) online.forfeit();
        }}
      />

      {finished && (
        <GameEndScreen
          hasLiveShrunkBoard
          outcome={outcome}
          reason={
            oppSurrendered
              ? `استسلم ${oppName}!`
              : surrendered
                ? "اخترت الاستسلام"
                : outcome === "win"
                  ? `ذاكرتك حادة وتفوقت على ${oppName}`
                  : outcome === "draw"
                    ? "تساوى عدد الأزواج"
                    : `تفوق ${oppName} في عدد الأزواج`
          }
          scoreText={`${myScore} - ${oppScore}`}
          playerName={playerName || "انت"}
          playerAvatar={playerAvatar}
          playerFrameId={playerFrameId}
          botName={oppName}
          botAvatar={oppAvatar}
          botFrameId={oppFrameId}
          onRematch={() => reset()}
          onExit={onExit}
        />
      )}
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from "react";
import { Flag, RotateCcw } from "lucide-react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useGameReward } from "../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../miniapp/PlayerAvatar";
import { createSeededRng, seededShuffle } from "../../miniapp/seededRng";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";

type Difficulty = "سهل" | "متوسط" | "صعب";

const EMOJI_DECK = [
  "🔥", "⚡", "🎯", "💎", "👑", "🚀", "🎮", "🍀", "🌙", "⭐",
  "🎲", "🏆", "🧩", "🎨", "🎵", "🦋", "🦊", "🐼", "🦁", "🍉",
];

interface CardItem {
  index: number;
  value: string;
  matchedBy: "player" | "bot" | null;
}

function createDeck(pairs: number, seed?: number): CardItem[] {
  const rng = seed ? createSeededRng(seed) : Math.random;
  const chosen = seededShuffle(EMOJI_DECK, rng).slice(0, pairs);
  const doubled = seededShuffle([...chosen, ...chosen], rng);
  return doubled.map((value, index) => ({ index, value, matchedBy: null }));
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
  const oppName = isOnline ? online.opponent?.name || botName : botName;
  const oppAvatar = isOnline ? online.opponent?.photoUrl || botAvatar : botAvatar;
  const oppFrameId = isOnline ? online.opponent?.frameId || null : null;

  const pairs = isOnline ? 10 : difficulty === "سهل" ? 8 : 10;
  const cols = pairs === 8 ? 4 : 5;
  const [cards, setCards] = useState<CardItem[]>(() =>
    createDeck(pairs, isOnline ? online.seed : undefined)
  );
  const [first, setFirst] = useState<number | null>(null);
  const [second, setSecond] = useState<number | null>(null);
  const [turn, setTurn] = useState<"player" | "bot">(() =>
    isOnline ? (online.turn === online.mySlot ? "player" : "bot") : "player"
  );
  const [scores, setScores] = useState({ player: 0, bot: 0 });
  const [busy, setBusy] = useState(false);
  const [surrendered, setSurrendered] = useState(false);
  const [oppSurrendered, setOppSurrendered] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const memoryRef = useRef<Map<number, string>>(new Map());

  const finished = surrendered || oppSurrendered || cards.every((c) => c.matchedBy !== null);
  const recallChance = difficulty === "سهل" ? 0.25 : difficulty === "متوسط" ? 0.55 : 0.9;

  const reset = useCallback((nextSeed?: number) => {
    setCards(createDeck(pairs, isOnline ? (nextSeed ?? online.seed) : undefined));
    setFirst(null);
    setSecond(null);
    setTurn("player");
    setScores({ player: 0, bot: 0 });
    setBusy(false);
    setSurrendered(false);
    setOppSurrendered(false);
    setConfirmSurrender(false);
    memoryRef.current.clear();
  }, [pairs, isOnline, online.seed]);

  const resolvePair = useCallback(
    (a: number, b: number, actor: "player" | "bot") => {
      const ca = cards[a];
      const cb = cards[b];
      if (!ca || !cb) return;
      memoryRef.current.set(a, ca.value);
      memoryRef.current.set(b, cb.value);

      if (ca.value === cb.value) {
        window.setTimeout(() => {
          setCards((prev) =>
            prev.map((c) =>
              c.index === a || c.index === b ? { ...c, matchedBy: actor } : c
            )
          );
          setScores((prev) => ({
            ...prev,
            [actor]: prev[actor] + 1,
          }));
          setFirst(null);
          setSecond(null);
          setBusy(false);
        }, 550);
      } else {
        window.setTimeout(() => {
          setFirst(null);
          setSecond(null);
          setTurn(actor === "player" ? "bot" : "player");
          setBusy(false);
        }, 950);
      }
    },
    [cards]
  );

  const cardsRef = useRef(cards);
  cardsRef.current = cards;
  const resolvePairRef = useRef(resolvePair);
  resolvePairRef.current = resolvePair;
  const firstRef = useRef(first);
  firstRef.current = first;

  const handlePlayerFlip = (idx: number) => {
    if (finished || busy || turn !== "player") return;
    if (cards[idx].matchedBy !== null || idx === first || idx === second) return;
    if (first === null) {
      setFirst(idx);
      memoryRef.current.set(idx, cards[idx].value);
      if (isOnline) online.sendMove("flip1", { idx });
    } else if (second === null) {
      setSecond(idx);
      setBusy(true);
      if (isOnline) {
        const isMatch = cards[first].value === cards[idx].value;
        const nextSlot: 0 | 1 = isMatch ? online.mySlot : online.mySlot === 0 ? 1 : 0;
        online.sendMove("flip2", { a: first, b: idx }, { nextTurn: nextSlot });
      }
      resolvePair(first, idx, "player");
    }
  };

  useEffect(() => {
    if (!isOnline) return;
    return online.subscribe((pkt) => {
      if (pkt.type === "rematch_start") {
        reset(pkt.seed);
        setTurn(pkt.turn === online.mySlot ? "player" : "bot");
        return;
      }
      if (pkt.type === "event" && pkt.event.kind === "flip1") {
        const d = pkt.event.payload as { idx?: number } | null;
        if (typeof d?.idx === "number") {
          setFirst(d.idx);
        }
        return;
      }
      if (pkt.type === "event" && pkt.event.kind === "flip2") {
        const d = pkt.event.payload as { a?: number; b?: number } | null;
        if (typeof d?.a === "number" && typeof d?.b === "number") {
          setFirst(d.a);
          setSecond(d.b);
          setBusy(true);
          resolvePairRef.current(d.a, d.b, "bot");
        }
      }
    });
  }, [isOnline, online, reset]);

  useEffect(() => {
    if (!isOnline || online.status !== "finished" || finished) return;
    if (online.winReason === "forfeit") {
      if (online.winnerSlot === online.mySlot) setOppSurrendered(true);
      else setSurrendered(true);
    }
  }, [isOnline, online.status, online.winnerSlot, online.winReason, online.mySlot, finished]);

  useEffect(() => {
    if (isOnline || finished || turn !== "bot" || busy) return;
    const open = cards.filter((c) => c.matchedBy === null);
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
        resolvePair(pickA!, pickB!, "bot");
      }, 600);
    }, 700);

    return () => window.clearTimeout(timer);
  }, [isOnline, finished, turn, busy, cards, recallChance, resolvePair]);

  const winner = oppSurrendered
    ? "player"
    : surrendered
      ? "bot"
      : scores.player > scores.bot
        ? "player"
        : scores.bot > scores.player
          ? "bot"
          : "draw";

  return (
    <div
      className="loki-wood-bg dark relative flex h-dvh flex-col items-center justify-center overflow-hidden px-4 text-[#f6ead7]"
      dir="rtl"
    >
      <div
        className={`absolute left-1/2 top-3 z-20 w-[calc(100%-1.5rem)] max-w-[410px] -translate-x-1/2 space-y-2 transition-all duration-500 ${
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
          <span className="rounded-full border border-[#c99c62]/40 bg-[#2f1e12]/90 px-3 py-1 text-[11px] font-extrabold text-[#f2d4a3]">
            {difficulty}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div
            className={`relative flex min-w-0 items-center justify-between gap-1.5 overflow-hidden rounded-xl border px-2 py-1.5 transition ${
              turn === "player" && !finished
                ? "border-[#d7ab71] bg-[#4b311d]/90 shadow-lg shadow-black/40"
                : "border-[#6b472b]/65 bg-[#2f1e12]/90"
            }`}
          >
            {customBanner && (
              <>
                <img
                  src={customBanner}
                  alt=""
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
                />
                <div className="pointer-events-none absolute inset-0 bg-[#1a0f08]/58" aria-hidden="true" />
              </>
            )}
            <div className="relative z-10 flex min-w-0 items-center gap-1.5">
              <PlayerAvatar name={playerName} photoUrl={playerAvatar} frameId={playerFrameId} size="xs" />
              <span className="truncate text-[11px] font-extrabold drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{playerName || "انت"}</span>
            </div>
            <span className="relative z-10 shrink-0 text-sm font-black text-[#f2cb8b] tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{scores.player}</span>
          </div>

          <div
            className={`flex min-w-0 items-center justify-between gap-1.5 rounded-xl border px-2 py-1.5 transition ${
              turn === "bot" && !finished
                ? "border-[#d4503f] bg-[#462119]/90 shadow-lg shadow-black/40"
                : "border-[#6b472b]/65 bg-[#2f1e12]/90"
            }`}
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <PlayerAvatar name={oppName} photoUrl={oppAvatar} frameId={oppFrameId} isBot={!isOnline} size="xs" />
              <span className="truncate text-[11px] font-extrabold">{oppName}</span>
            </div>
            <span className="shrink-0 text-sm font-black text-[#eb7f70] tabular-nums">{scores.bot}</span>
          </div>
        </div>
      </div>

      <div
        className="relative z-10 w-full max-w-md space-y-2.5 origin-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          transform: finished ? "translateY(-22vh) scale(0.58)" : "translateY(0) scale(1)",
        }}
      >
        <p
          className={`text-center text-sm font-extrabold text-[#f2d4a3] transition-opacity duration-300 ${
            finished ? "opacity-0" : "opacity-100"
          }`}
        >
          {turn === "player" ? "دورك — اختر بطاقتين متطابقتين" : `${oppName} يختار...`}
        </p>

        <div
          className="loki-wood-board-frame grid gap-2 rounded-[28px] p-3"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {cards.map((card) => {
            const revealed =
              card.matchedBy !== null || card.index === first || card.index === second;
            return (
              <button
                key={card.index}
                type="button"
                disabled={revealed || busy || turn !== "player"}
                onClick={() => handlePlayerFlip(card.index)}
                className={`flex aspect-square cursor-pointer flex-col items-center justify-center rounded-2xl border text-2xl font-black transition active:scale-90 ${
                  card.matchedBy === "player"
                    ? "border-[#d7ab71] bg-[#d7ab71]/25 shadow-inner"
                    : card.matchedBy === "bot"
                      ? "border-[#d4503f] bg-[#c73c2e]/25 shadow-inner"
                      : revealed
                        ? "border-[#e5be79]/65 bg-[#5b3b23]"
                        : "border-[#6b472b]/80 bg-[#3a2517] hover:bg-[#4b311d] shadow-[inset_0_1px_0_rgba(255,228,192,0.12)]"
                }`}
              >
                <span className={!revealed ? "text-[#d7ab71]/85" : ""}>
                  {revealed ? card.value : "❔"}
                </span>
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
          outcome={winner === "draw" ? "draw" : winner === "player" ? "win" : "loss"}
          reason={
            oppSurrendered
              ? `استسلم ${oppName}!`
              : surrendered
                ? "اخترت الاستسلام"
                : winner === "player"
                  ? `ذاكرتك حادة وتفوقت على ${oppName}`
                  : winner === "draw"
                    ? "تساوى عدد الأزواج"
                    : `تفوق ${oppName} في عدد الأزواج`
          }
          scoreText={`${scores.player} - ${scores.bot}`}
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

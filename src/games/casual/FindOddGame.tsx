import { useCallback, useEffect, useRef, useState } from "react";
import { Flag, RotateCcw } from "lucide-react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useGameReward } from "../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../miniapp/PlayerAvatar";
import { PlayerBannerBg } from "../../miniapp/PlayerBannerBg";
import { createSeededRng, seededShuffle } from "../../miniapp/seededRng";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";
import { FIND_SYMBOLS } from "./findSymbols";
import { FindSymbolIcon } from "./FindSymbolIcon";

type Difficulty = "سهل" | "متوسط" | "صعب";

interface RoundData {
  left: string[];
  right: string[];
  target: string;
}

function generateRound(count: number, seed?: number): RoundData {
  const rng = seed ? createSeededRng(seed) : Math.random;
  const pool = seededShuffle(FIND_SYMBOLS, rng);
  const target = pool[0];
  const leftUnique = pool.slice(1, count);
  const rightUnique = pool.slice(count, count * 2 - 1);
  return {
    left: seededShuffle([...leftUnique, target], rng),
    right: seededShuffle([...rightUnique, target], rng),
    target,
  };
}

interface FindOddGameProps {
  difficulty: Difficulty;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName?: string;
  botAvatar?: string | null;
  onExit: () => void;
}

export function FindOddGame({
  difficulty,
  playerName,
  playerAvatar,
  playerFrameId,
  botName = "𝒍𝒐𝒌𝒊",
  botAvatar,
  onExit,
}: FindOddGameProps) {
  const { customBanner } = useGameReward();
  const online = useOnlineMatch();
  const isOnline = online.isOnline;
  const oppName = isOnline ? online.opponent?.name || botName : botName;
  const oppAvatar = isOnline ? online.opponent?.photoUrl || botAvatar : botAvatar;
  const oppFrameId = isOnline ? online.opponent?.frameId || null : null;

  const symbolCount = isOnline ? 8 : difficulty === "سهل" ? 6 : 8;
  const targetScore = 5;
  const botDelayMs =
    difficulty === "سهل" ? 6200 : difficulty === "متوسط" ? 4100 : 2500;

  const [seedBase, setSeedBase] = useState(() => (isOnline ? online.seed : 0));
  const [roundNum, setRoundNum] = useState(1);
  const [roundData, setRoundData] = useState<RoundData>(() =>
    generateRound(symbolCount, isOnline ? online.seed + 1 : undefined)
  );
  const [scores, setScores] = useState({ player: 0, bot: 0 });
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [roundLocked, setRoundLocked] = useState(false);
  const [wrongPick, setWrongPick] = useState<{ circleIdx: number; sym: string } | null>(null);
  const [surrendered, setSurrendered] = useState(false);
  const [oppSurrendered, setOppSurrendered] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const advanceTimerRef = useRef<number | null>(null);

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearAdvanceTimer, [clearAdvanceTimer]);

  const winner = oppSurrendered
    ? "player"
    : surrendered
      ? "bot"
      : scores.player >= targetScore
        ? "player"
        : scores.bot >= targetScore
          ? "bot"
          : null;

  const nextRound = useCallback(() => {
    setRoundNum((n) => {
      const next = n + 1;
      setRoundData(generateRound(symbolCount, isOnline ? seedBase + next : undefined));
      return next;
    });
    setFeedback(null);
    setWrongPick(null);
    setRoundLocked(false);
  }, [symbolCount, isOnline, seedBase]);

  const reset = useCallback((nextSeed?: number) => {
    clearAdvanceTimer();
    const s = isOnline ? (nextSeed ?? online.seed) : 0;
    setSeedBase(s);
    setRoundNum(1);
    setRoundData(generateRound(symbolCount, isOnline ? s + 1 : undefined));
    setScores({ player: 0, bot: 0 });
    setFeedback(null);
    setWrongPick(null);
    setRoundLocked(false);
    setSurrendered(false);
    setOppSurrendered(false);
    setConfirmSurrender(false);
  }, [symbolCount, clearAdvanceTimer, isOnline, online.seed]);

  const scheduleNextRound = useCallback(
    (delayMs: number) => {
      clearAdvanceTimer();
      advanceTimerRef.current = window.setTimeout(() => {
        advanceTimerRef.current = null;
        nextRound();
      }, delayMs);
    },
    [clearAdvanceTimer, nextRound]
  );

  const roundNumRef = useRef(roundNum);
  roundNumRef.current = roundNum;
  const roundLockedRef = useRef(roundLocked);
  roundLockedRef.current = roundLocked;
  const scheduleNextRoundRef = useRef(scheduleNextRound);
  scheduleNextRoundRef.current = scheduleNextRound;

  const onlineRef = useRef(online);
  onlineRef.current = online;

  // Keep seed synced once online seed arrives from server.
  useEffect(() => {
    if (!isOnline || !online.seed) return;
    if (online.seed !== seedBase && scores.player === 0 && scores.bot === 0 && roundNum === 1) {
      setSeedBase(online.seed);
      setRoundData(generateRound(symbolCount, online.seed + 1));
    }
  }, [isOnline, online.seed, seedBase, scores.player, scores.bot, roundNum, symbolCount]);

  useEffect(() => {
    if (!isOnline) return;
    return onlineRef.current.subscribe((pkt) => {
      if (pkt.type === "rematch_start") {
        reset(pkt.seed);
        return;
      }
      if (pkt.type === "event" && pkt.event.kind === "round_claim") {
        if (!pkt.isReplay && pkt.event.fromSlot === onlineRef.current.mySlot) return;
        const d = pkt.event.payload as {
          roundNum?: number;
          correct?: boolean;
          scorerSlot?: number;
        } | null;
        if (!d || d.roundNum !== roundNumRef.current || roundLockedRef.current) return;
        setRoundLocked(true);
        const mySlot = onlineRef.current.mySlot;
        const resolvedScorerSlot =
          typeof d.scorerSlot === "number"
            ? d.scorerSlot
            : d.correct
              ? pkt.event.fromSlot
              : pkt.event.fromSlot === 0
                ? 1
                : 0;
        const iScored = resolvedScorerSlot === mySlot;
        if (iScored) {
          setScores((prev) => ({ ...prev, player: prev.player + 1 }));
          setFeedback({ text: `أخطأ ${oppName}! +1 لك`, ok: true });
        } else {
          setScores((prev) => ({ ...prev, bot: prev.bot + 1 }));
          setFeedback({ text: `${oppName} أسرع! +1 له`, ok: false });
        }
        scheduleNextRoundRef.current(1100);
      }
    });
  }, [isOnline, oppName, reset]);

  useEffect(() => {
    if (!isOnline || online.status !== "finished" || winner) return;
    if (online.winReason === "forfeit") {
      if (online.winnerSlot === online.mySlot) setOppSurrendered(true);
      else setSurrendered(true);
    }
  }, [isOnline, online.status, online.winnerSlot, online.winReason, online.mySlot, winner]);

  // Bot steals the point if the player doesn't answer in time (offline only)
  useEffect(() => {
    if (isOnline || winner || roundLocked) return;
    const jitter = Math.floor(Math.random() * 850);
    const id = window.setTimeout(() => {
      setRoundLocked(true);
      setScores((prev) => ({ ...prev, bot: prev.bot + 1 }));
      setFeedback({ text: `${oppName} أسرع! +1 له`, ok: false });
      scheduleNextRound(1350);
    }, botDelayMs + jitter);
    return () => window.clearTimeout(id);
  }, [isOnline, roundNum, winner, roundLocked, botDelayMs, scheduleNextRound, oppName]);

  // Single-attempt rule: right = +1 player, wrong = reveal correct match + +1 opponent
  const handlePick = (sym: string, circleIdx: number) => {
    if (winner || roundLocked || online.isSpectator) return;
    setRoundLocked(true);
    const otherSlot: 0 | 1 = online.mySlot === 0 ? 1 : 0;

    if (sym === roundData.target) {
      if (isOnline) {
        online.sendMove("round_claim", {
          roundNum,
          correct: true,
          scorerSlot: online.mySlot,
        });
      }
      setScores((prev) => ({ ...prev, player: prev.player + 1 }));
      setFeedback({ text: "صح! نقطة لك", ok: true });
      scheduleNextRound(1100);
    } else {
      if (isOnline) {
        online.sendMove("round_claim", {
          roundNum,
          correct: false,
          scorerSlot: otherSlot,
        });
      }
      setWrongPick({ circleIdx, sym });
      setScores((prev) => ({ ...prev, bot: prev.bot + 1 }));
      setFeedback({ text: `خطأ! نقطة لـ ${oppName}`, ok: false });
      scheduleNextRound(1500);
    }
  };

  const renderCircle = (items: string[], offset: number, circleIdx: number) => {
    const centerIndex = (roundNum + offset) % items.length;
    const ring = items.map((_, i) => i).filter((i) => i !== centerIndex);
    return (
      <div
        className="loki-wood-board-frame relative mx-auto aspect-square rounded-full border-2 border-[#d7ab71]/55 shadow-2xl"
        style={{ width: "min(47vw, 29.5vh, 212px)", height: "min(47vw, 29.5vh, 212px)" }}
      >
        {items.map((sym, idx) => {
          let x = 50;
          let y = 50;
          if (idx !== centerIndex) {
            const slot = ring.indexOf(idx);
            const angle = (-90 + (slot * 360) / Math.max(ring.length, 1)) * (Math.PI / 180);
            const radius = 33.5;
            x = 50 + Math.cos(angle) * radius;
            y = 50 + Math.sin(angle) * radius;
          }
          const revealCorrect = roundLocked && sym === roundData.target;
          const isWrongPicked =
            wrongPick !== null &&
            wrongPick.circleIdx === circleIdx &&
            wrongPick.sym === sym;

          return (
            <button
              key={`${circleIdx}-${sym}-${idx}`}
              type="button"
              disabled={Boolean(winner) || roundLocked}
              onClick={() => handlePick(sym, circleIdx)}
              style={{ left: `${x}%`, top: `${y}%` }}
              className={`absolute flex h-[23%] w-[23%] -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full p-1 transition-all duration-300 active:scale-90 disabled:cursor-default ${
                revealCorrect
                  ? "z-10 scale-125 bg-emerald-500/35 ring-2 ring-[#ffe094] shadow-[0_0_16px_rgba(255,224,148,0.65)]"
                  : isWrongPicked
                    ? "z-10 scale-105 bg-rose-600/45 ring-2 ring-rose-400"
                    : "hover:bg-[#d7ab71]/18"
              }`}
              aria-label={sym}
            >
              <FindSymbolIcon id={sym} className="h-full w-full" />
            </button>
          );
        })}
      </div>
    );
  };

  const isOver = Boolean(winner);

  return (
    <div
      className="loki-wood-bg dark relative flex h-dvh w-full flex-col items-center justify-between overflow-hidden px-3 py-3 text-[#f6ead7]"
      dir="rtl"
    >
      {/* Compact non-overlapping top HUD */}
      <div
        className={`relative z-20 w-full max-w-[400px] space-y-2 transition-all duration-500 ${
          isOver ? "pointer-events-none -translate-y-4 opacity-0" : "opacity-100"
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
            الجولة {roundNum} · {targetScore} نقاط
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="relative flex min-w-0 items-center justify-between gap-1.5 overflow-hidden rounded-xl border border-[#d7ab71]/50 bg-[#2f1e12]/90 px-2 py-1.5">
            <PlayerBannerBg
              src={
                online.isSpectator
                  ? online.me?.bannerUrl || null
                  : (isOnline ? online.me?.bannerUrl : null) || customBanner
              }
              className="opacity-100"
              overlayClassName="bg-[#1a0f08]/58"
            />
            <div className="relative z-10 flex min-w-0 items-center gap-1.5">
              <PlayerAvatar name={playerName} photoUrl={playerAvatar} frameId={playerFrameId} size="xs" />
              <span className="truncate text-[11px] font-extrabold drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{playerName || "انت"}</span>
            </div>
            <span className="relative z-10 shrink-0 text-sm font-black text-[#f2cb8b] tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">
              {scores.player}/{targetScore}
            </span>
          </div>

          <div className="relative flex min-w-0 items-center justify-between gap-1.5 overflow-hidden rounded-xl border border-[#d4503f]/50 bg-[#2f1e12]/90 px-2 py-1.5">
            <PlayerBannerBg
              src={isOnline ? online.opponent?.bannerUrl || null : null}
              className="opacity-100"
              overlayClassName="bg-[#1a0f08]/58"
            />
            <div className="relative z-10 flex min-w-0 items-center gap-1.5">
              <PlayerAvatar name={oppName} photoUrl={oppAvatar} frameId={oppFrameId} isBot={!isOnline} size="xs" />
              <span className="truncate text-[11px] font-extrabold drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{oppName}</span>
            </div>
            <span className="relative z-10 shrink-0 text-sm font-black text-[#eb7f70] tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">
              {scores.bot}/{targetScore}
            </span>
          </div>
        </div>
      </div>

      {/* Center Circles (shrinks cleanly to top half on game over) */}
      <div
        className="relative z-10 flex w-full max-w-[400px] flex-1 flex-col items-center justify-center gap-2.5 origin-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          transform: isOver ? "translateY(-19vh) scale(0.56)" : "translateY(0) scale(1)",
        }}
      >
        <p
          className={`min-h-[20px] text-center text-xs font-extrabold transition-opacity duration-300 ${
            isOver ? "opacity-0" : "opacity-100"
          } ${
            feedback ? (feedback.ok ? "text-emerald-300" : "text-[#ff8f80]") : "text-[#f2d4a3]/90"
          }`}
        >
          {feedback ? feedback.text : "اختر الشكل المتكرر بين الدائرتين (محاولة واحدة!)"}
        </p>

        {renderCircle(roundData.left, 0, 0)}
        {renderCircle(roundData.right, 3, 1)}
      </div>

      <button
        type="button"
        onClick={() => reset()}
        className={`loki-wood-btn-dark relative z-20 flex w-full max-w-[400px] cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition active:scale-[0.985] ${
          isOver || isOnline ? "pointer-events-none translate-y-4 opacity-0" : "opacity-100"
        }`}
      >
        <RotateCcw className="h-3.5 w-3.5 text-[#d7ab71]" />
        <span>إعادة المباراة</span>
      </button>

      <SurrenderConfirmModal
        open={confirmSurrender}
        onCancel={() => setConfirmSurrender(false)}
        onConfirm={() => {
          clearAdvanceTimer();
          setConfirmSurrender(false);
          setRoundLocked(true);
          setSurrendered(true);
          if (isOnline) online.forfeit();
        }}
      />

      {winner && (
        <GameEndScreen
          hasLiveShrunkBoard
          outcome={winner === "player" ? "win" : "loss"}
          reason={
            oppSurrendered
              ? `استسلم ${oppName}!`
              : surrendered
                ? "اخترت الاستسلام"
                : winner === "player"
                  ? `ملاحظتك سريعة وخطفت الأشكال قبل ${oppName}`
                  : `كان ${oppName} أسرع هذه المرة`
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

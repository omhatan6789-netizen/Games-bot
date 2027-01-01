import { useCallback, useEffect, useState } from "react";
import { Flag, RotateCcw, Timer } from "lucide-react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useGameReward } from "../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../miniapp/PlayerAvatar";
import { PlayerBannerBg } from "../../miniapp/PlayerBannerBg";
import { createSeededRng } from "../../miniapp/seededRng";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";

type Difficulty = "سهل" | "متوسط" | "صعب";

function createSolved(size: number): number[] {
  const n = size * size;
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? 0 : i + 1));
}

function getNeighbors(emptyIdx: number, size: number): number[] {
  const r = Math.floor(emptyIdx / size);
  const c = emptyIdx % size;
  const out: number[] = [];
  if (r > 0) out.push((r - 1) * size + c);
  if (r < size - 1) out.push((r + 1) * size + c);
  if (c > 0) out.push(r * size + (c - 1));
  if (c < size - 1) out.push(r * size + (c + 1));
  return out;
}

function shuffleBoard(size: number, steps: number, seed?: number): number[] {
  const rng = seed ? createSeededRng(seed) : Math.random;
  const arr = createSolved(size);
  let empty = arr.length - 1;
  let prev = -1;
  for (let i = 0; i < steps; i++) {
    const nbs = getNeighbors(empty, size).filter((x) => x !== prev);
    const pick = nbs[Math.floor(rng() * nbs.length)];
    [arr[empty], arr[pick]] = [arr[pick], arr[empty]];
    prev = empty;
    empty = pick;
  }
  return arr;
}

function countCorrect(board: number[]): number {
  let c = 0;
  for (let i = 0; i < board.length - 1; i++) {
    if (board[i] === i + 1) c++;
  }
  return c;
}

interface NumberSortGameProps {
  difficulty: Difficulty;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName?: string;
  botAvatar?: string | null;
  onExit: () => void;
}

export function NumberSortGame({
  difficulty,
  playerName,
  playerAvatar,
  playerFrameId,
  botName = "𝒍𝒐𝒌𝒊",
  botAvatar,
  onExit,
}: NumberSortGameProps) {
  const { customBanner } = useGameReward();
  const online = useOnlineMatch();
  const isOnline = online.isOnline;
  const oppName = isOnline ? online.opponent?.name || botName : botName;
  const oppAvatar = isOnline ? online.opponent?.photoUrl || botAvatar : botAvatar;
  const oppFrameId = isOnline ? online.opponent?.frameId || null : null;

  const size = isOnline ? 4 : difficulty === "سهل" ? 3 : 4;
  const goal = size * size - 1;
  const botStepMs = difficulty === "سهل" ? 1350 : difficulty === "متوسط" ? 900 : 600;
  const shuffleSteps = isOnline ? 55 : difficulty === "سهل" ? 28 : difficulty === "متوسط" ? 55 : 95;
  const totalSeconds = isOnline ? 120 : difficulty === "سهل" ? 90 : difficulty === "متوسط" ? 120 : 150;

  const [board, setBoard] = useState<number[]>(() =>
    shuffleBoard(size, shuffleSteps, isOnline ? online.seed : undefined)
  );
  const [moves, setMoves] = useState(0);
  const [botProgress, setBotProgress] = useState(0);
  const [timeLeft, setTimeLeft] = useState(totalSeconds);
  const [result, setResult] = useState<null | { won: boolean; reason: string }>(null);
  const [confirmSurrender, setConfirmSurrender] = useState(false);

  const myProgress = countCorrect(board);

  const reset = useCallback((nextSeed?: number) => {
    setBoard(shuffleBoard(size, shuffleSteps, isOnline ? (nextSeed ?? online.seed) : undefined));
    setMoves(0);
    setBotProgress(0);
    setTimeLeft(totalSeconds);
    setResult(null);
    setConfirmSurrender(false);
  }, [size, shuffleSteps, totalSeconds, isOnline, online.seed]);

  useEffect(() => {
    if (!isOnline) return;
    return online.subscribe((pkt) => {
      if (pkt.type === "rematch_start") {
        reset(pkt.seed);
        return;
      }
      if (pkt.type === "stream" && pkt.stream.kind === "progress") {
        const d = pkt.stream.payload as { correct?: number } | null;
        if (typeof d?.correct === "number") setBotProgress(d.correct);
      } else if (pkt.type === "event" && pkt.event.kind === "win") {
        const iWon = pkt.event.fromSlot === online.mySlot;
        if (iWon) {
          setResult({ won: true, reason: "أنهيت الترتيب أولًا!" });
        } else {
          setBotProgress(goal);
          setResult({ won: false, reason: `أنهى ${oppName} الترتيب أولًا!` });
        }
      }
    });
  }, [isOnline, online, oppName, goal, reset]);

  useEffect(() => {
    if (!isOnline || online.status !== "finished" || result) return;
    if (online.winReason === "forfeit") {
      const iWon = online.winnerSlot === online.mySlot;
      setResult({ won: iWon, reason: iWon ? `استسلم ${oppName}!` : "اخترت الاستسلام" });
    }
  }, [isOnline, online.status, online.winnerSlot, online.winReason, online.mySlot, result, oppName]);

  const handleTileClick = (idx: number) => {
    if (result || online.isSpectator) return;
    const empty = board.indexOf(0);
    const nbs = getNeighbors(empty, size);
    if (!nbs.includes(idx)) return;
    const next = board.slice();
    [next[empty], next[idx]] = [next[idx], next[empty]];
    const nextCorrect = countCorrect(next);
    setBoard(next);
    setMoves((m) => m + 1);
    if (isOnline) {
      online.sendStream("progress", { correct: nextCorrect });
    }
    if (nextCorrect === goal) {
      setResult({ won: true, reason: `أنهيت ترتيب الأرقام قبل ${oppName}!` });
      if (isOnline) {
        online.sendMove("win", { moves: moves + 1 });
        online.sendFinish(online.mySlot, "أنهى الترتيب أولًا");
      }
    }
  };

  useEffect(() => {
    if (result) return;
    if (timeLeft <= 0) {
      const won = myProgress >= botProgress;
      setResult({
        won,
        reason: won
          ? "انتهى الوقت وتفوقت بعدد الأرقام الصحيحة!"
          : `انتهى الوقت وكان ${oppName} متقدمًا.`,
      });
      return;
    }
    const id = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [timeLeft, result, myProgress, botProgress, oppName]);

  useEffect(() => {
    if (isOnline || result) return;
    const pace = botStepMs * (difficulty === "سهل" ? 3.2 : difficulty === "متوسط" ? 2.6 : 2.1);
    const id = window.setInterval(() => {
      setBotProgress((p) => {
        if (Math.random() < 0.72) {
          const next = Math.min(goal, p + 1);
          if (next >= goal) {
            setResult({ won: false, reason: `أنهى ${oppName} الترتيب أولًا!` });
          }
          return next;
        }
        return p;
      });
    }, pace);
    return () => window.clearInterval(id);
  }, [isOnline, result, botStepMs, difficulty, goal, oppName]);

  const isOver = Boolean(result);

  return (
    <div
      className="loki-wood-bg dark relative flex h-dvh flex-col items-center justify-between gap-3 overflow-hidden px-4 py-3 text-[#f6ead7]"
      dir="rtl"
    >
      <div
        className={`relative z-20 w-full max-w-[410px] shrink-0 space-y-2 transition-all duration-500 ${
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
          <span
            className={`flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold tabular-nums ring-1 ${
              timeLeft <= 10
                ? "bg-[#5a1e18]/85 text-[#ffb4a8] ring-[#d4503f]/60"
                : "bg-[#2f1e12]/90 text-[#f2d4a3] ring-[#c99c62]/40"
            }`}
          >
            <Timer className="h-3.5 w-3.5" />
            {timeLeft}ث
          </span>
        </div>

        {/* Compact Race bars with Telegram avatars */}
        <div className="loki-wood-panel space-y-2 rounded-2xl p-2.5">
          {(() => {
            const myBanner = online.isSpectator
              ? online.me?.bannerUrl || null
              : (isOnline ? online.me?.bannerUrl : null) || customBanner;
            const oppBanner = isOnline ? online.opponent?.bannerUrl || null : null;
            return (
              <>
                <div className={`relative flex items-center gap-2 overflow-hidden rounded-xl ${myBanner ? "p-1.5" : ""}`}>
                  <PlayerBannerBg src={myBanner} className="opacity-100" overlayClassName="bg-[#1a0f08]/58" />
                  <PlayerAvatar name={playerName} photoUrl={playerAvatar} frameId={playerFrameId} size="xs" className="relative z-10" />
                  <div className="relative z-10 min-w-0 flex-1 space-y-1">
                    <div className="flex justify-between gap-2 text-[11px] font-extrabold">
                      <span className="truncate drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{playerName || "انت"}</span>
                      <span className="shrink-0 text-[#f2cb8b] tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">
                        {myProgress}/{goal} · {moves} حركة
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[#1a0f08]/85">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-[#e5be79] to-[#bd8c4f] transition-all"
                        style={{ width: `${(myProgress / goal) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className={`relative flex items-center gap-2 overflow-hidden rounded-xl ${oppBanner ? "p-1.5" : ""}`}>
                  <PlayerBannerBg src={oppBanner} className="opacity-100" overlayClassName="bg-[#1a0f08]/58" />
                  <PlayerAvatar name={oppName} photoUrl={oppAvatar} frameId={oppFrameId} isBot={!isOnline} size="xs" className="relative z-10" />
                  <div className="relative z-10 min-w-0 flex-1 space-y-1">
                    <div className="flex justify-between gap-2 text-[11px] font-extrabold">
                      <span className="truncate drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{oppName}</span>
                      <span className="shrink-0 text-[#eb7f70] tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">
                        {botProgress}/{goal}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[#1a0f08]/85">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-[#e0604f] to-[#a92e22] transition-all"
                        style={{ width: `${(botProgress / goal) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      </div>

      {/* Sliding Puzzle Grid */}
      <div
        className="relative z-10 my-auto w-full max-w-sm origin-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          transform: isOver ? "translateY(-22vh) scale(0.58)" : "translateY(0) scale(1)",
        }}
      >
        <div
          className="loki-wood-board-frame grid gap-2 rounded-[28px] p-3"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
          dir="ltr"
        >
          {board.map((val, idx) => {
            const correct = val !== 0 && val === idx + 1;
            return (
              <button
                key={idx}
                type="button"
                disabled={val === 0 || Boolean(result)}
                onClick={() => handleTileClick(idx)}
                className={`flex aspect-square items-center justify-center rounded-2xl text-2xl font-black tabular-nums transition active:scale-95 ${
                  val === 0
                    ? "bg-[#1a0f08] shadow-[inset_0_3px_8px_rgba(0,0,0,0.65)] cursor-default"
                    : correct
                      ? "bg-gradient-to-br from-[#e7c589] via-[#d7ab71] to-[#b38042] text-[#24150a] shadow-[inset_0_1px_0_rgba(255,244,220,0.6),0_4px_10px_rgba(0,0,0,0.45)] cursor-pointer"
                      : "bg-gradient-to-br from-[#6d4528] to-[#4b2d18] text-[#f7e8d2] border border-[#c99c62]/25 shadow-[inset_0_1px_0_rgba(255,228,192,0.16),0_4px_8px_rgba(0,0,0,0.4)] hover:brightness-110 cursor-pointer"
                }`}
              >
                {val || ""}
              </button>
            );
          })}
        </div>
        <p
          className={`mt-3 text-center text-xs font-medium text-[#e5cfa8]/80 transition-opacity duration-300 ${
            isOver ? "opacity-0" : "opacity-100"
          }`}
        >
          حرّك الرقم المجاور للمربع الفارغ لترتيب الأرقام تصاعديًا
        </p>
      </div>

      <button
        type="button"
        onClick={() => reset()}
        className={`loki-wood-btn-dark absolute bottom-6 z-20 flex w-[calc(100%-2rem)] max-w-md cursor-pointer items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold transition active:scale-[0.985] ${
          isOver || isOnline ? "pointer-events-none translate-y-4 opacity-0" : "opacity-100"
        }`}
      >
        <RotateCcw className="h-4 w-4 text-[#d7ab71]" />
        <span>إعادة الترتيب</span>
      </button>

      <SurrenderConfirmModal
        open={confirmSurrender}
        onCancel={() => setConfirmSurrender(false)}
        onConfirm={() => {
          setConfirmSurrender(false);
          setResult({ won: false, reason: "اخترت الاستسلام" });
          if (isOnline) online.forfeit();
        }}
      />

      {result && (
        <GameEndScreen
          hasLiveShrunkBoard
          outcome={result.won ? "win" : "loss"}
          reason={result.reason}
          scoreText={`${myProgress}/${goal} صحيح`}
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

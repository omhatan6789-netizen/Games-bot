import { useCallback, useEffect, useRef, useState } from "react";
import { Flag, RotateCcw } from "lucide-react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useGameReward } from "../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../miniapp/PlayerAvatar";
import { PlayerBannerBg } from "../../miniapp/PlayerBannerBg";
import { createSeededRng } from "../../miniapp/seededRng";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";

type Difficulty = "سهل" | "متوسط" | "صعب";

interface GuessEntry {
  by: "player" | "bot";
  name: string;
  guess: number;
  hint: string;
}

interface NumberGuessGameProps {
  difficulty: Difficulty;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName?: string;
  botAvatar?: string | null;
  onExit: () => void;
}

export function NumberGuessGame({
  difficulty,
  playerName,
  playerAvatar,
  playerFrameId,
  botName = "𝒍𝒐𝒌𝒊",
  botAvatar,
  onExit,
}: NumberGuessGameProps) {
  const { customBanner } = useGameReward();
  const online = useOnlineMatch();
  const isOnline = online.isOnline;
  const oppName = isOnline ? online.opponent?.name || botName : botName;
  const oppAvatar = isOnline ? online.opponent?.photoUrl || botAvatar : botAvatar;
  const oppFrameId = isOnline ? online.opponent?.frameId || null : null;

  const maxVal = isOnline ? 100 : difficulty === "سهل" ? 50 : difficulty === "متوسط" ? 100 : 200;
  const maxAttempts = isOnline ? 9 : difficulty === "سهل" ? 8 : difficulty === "متوسط" ? 9 : 10;

  const pickSecret = useCallback(
    (s?: number) => {
      const rng = s ? createSeededRng(s) : Math.random;
      return Math.floor(rng() * maxVal) + 1;
    },
    [maxVal]
  );

  const [secret, setSecret] = useState(() => pickSecret(isOnline ? online.seed : undefined));
  const [low, setLow] = useState(1);
  const [high, setHigh] = useState(maxVal);
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<GuessEntry[]>([]);
  const [turn, setTurn] = useState<"player" | "bot">(() =>
    isOnline ? (online.turn === online.mySlot ? "player" : "bot") : "player"
  );
  const [winner, setWinner] = useState<"player" | "bot" | "draw" | null>(null);
  const [surrendered, setSurrendered] = useState(false);
  const [oppSurrendered, setOppSurrendered] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [hint, setHint] = useState(`اختر رقمًا بين 1 و ${maxVal}`);

  const reset = useCallback((nextSeed?: number) => {
    setSecret(pickSecret(isOnline ? (nextSeed ?? online.seed) : undefined));
    setLow(1);
    setHigh(maxVal);
    setInput("");
    setHistory([]);
    setTurn("player");
    setWinner(null);
    setSurrendered(false);
    setOppSurrendered(false);
    setConfirmSurrender(false);
    setHint(`اختر رقمًا بين 1 و ${maxVal}`);
  }, [maxVal, pickSecret, isOnline, online.seed]);

  const makeGuess = useCallback(
    (num: number, actor: "player" | "bot", fromRemote = false) => {
      if (winner) return;
      if (isOnline && actor === "player" && !fromRemote) {
        online.sendMove("guess", { num }, { nextTurn: online.mySlot === 0 ? 1 : 0 });
      }
      const actorName = actor === "player" ? playerName || "انت" : oppName;
      let msg = "";
      if (num === secret) {
        msg = "إجابة صحيحة! 🎯";
        setHistory((h) => [{ by: actor, name: actorName, guess: num, hint: msg }, ...h]);
        setHint(`${actorName} خمن الرقم (${secret})!`);
        setWinner(actor);
        if (isOnline && actor === "player" && !fromRemote) {
          online.sendFinish(online.mySlot, `خمن الرقم ${secret}`);
        }
        return;
      }
      if (num < secret) {
        msg = "أكبر ⬆️";
        setLow((prev) => Math.max(prev, num + 1));
      } else {
        msg = "أصغر ⬇️";
        setHigh((prev) => Math.min(prev, num - 1));
      }
      setHint(`${num}: الرقم ${msg}`);
      setHistory((h) => {
        const next = [{ by: actor, name: actorName, guess: num, hint: msg }, ...h];
        if (next.length >= maxAttempts * 2) {
          setWinner("draw");
          if (isOnline && actor === "player" && !fromRemote) {
            online.sendFinish("draw", "انتهت المحاولات");
          }
        }
        return next;
      });
      setTurn(actor === "player" ? "bot" : "player");
    },
    [winner, playerName, oppName, secret, maxAttempts, isOnline, online]
  );

  const makeGuessRef = useRef(makeGuess);
  makeGuessRef.current = makeGuess;

  useEffect(() => {
    if (!isOnline) return;
    return online.subscribe((pkt) => {
      if (pkt.type === "rematch_start") {
        reset(pkt.seed);
        setTurn(pkt.turn === online.mySlot ? "player" : "bot");
        return;
      }
      if (pkt.type === "event" && pkt.event.kind === "guess") {
        if (!pkt.isReplay && !online.isSpectator && pkt.event.fromSlot === online.mySlot) return;
        const d = pkt.event.payload as { num?: number } | null;
        if (typeof d?.num === "number") {
          const who = pkt.event.fromSlot === online.mySlot ? "player" : "bot";
          makeGuessRef.current(d.num, who, true);
        }
      }
    });
  }, [isOnline, online, reset]);

  useEffect(() => {
    if (!isOnline || online.status !== "finished" || winner) return;
    if (online.winReason === "forfeit") {
      if (online.winnerSlot === online.mySlot) {
        setOppSurrendered(true);
        setWinner("player");
      } else {
        setSurrendered(true);
        setWinner("bot");
      }
    }
  }, [isOnline, online.status, online.winnerSlot, online.winReason, online.mySlot, winner]);

  useEffect(() => {
    if (isOnline || winner || turn !== "bot") return;
    const id = window.setTimeout(() => {
      let guess: number;
      if (difficulty === "صعب") {
        guess = Math.floor((low + high) / 2);
      } else if (difficulty === "متوسط") {
        const mid = Math.floor((low + high) / 2);
        const spread = Math.max(1, Math.floor((high - low) * 0.25));
        guess = Math.min(high, Math.max(low, mid + Math.floor(Math.random() * (spread * 2 + 1)) - spread));
      } else {
        guess = low + Math.floor(Math.random() * Math.max(1, high - low + 1));
      }
      makeGuess(guess, "bot");
    }, 850);
    return () => window.clearTimeout(id);
  }, [isOnline, winner, turn, low, high, difficulty, makeGuess]);

  const submitPlayer = () => {
    if (winner || turn !== "player") return;
    const val = Number(input);
    if (!Number.isInteger(val) || val < 1 || val > maxVal) {
      setHint(`اكتب رقمًا بين 1 و ${maxVal}`);
      return;
    }
    setInput("");
    makeGuess(val, "player");
  };

  const isOver = Boolean(winner);

  return (
    <div
      className="loki-wood-bg dark relative flex h-dvh w-full flex-col items-center justify-between overflow-hidden px-3 py-3 text-[#f6ead7]"
      dir="rtl"
    >
      {/* Compact top bar */}
      <div
        className={`relative z-20 w-full max-w-[410px] space-y-2 transition-all duration-500 ${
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
            النطاق: {low} - {high}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div
            className={`relative flex min-w-0 items-center gap-1.5 overflow-hidden rounded-xl border px-2 py-1.5 transition ${
              turn === "player" && !winner
                ? "border-[#d7ab71] bg-[#4b311d]/90 shadow-lg shadow-black/40"
                : "border-[#6b472b]/65 bg-[#2f1e12]/90"
            }`}
          >
            <PlayerBannerBg
              src={
                online.isSpectator
                  ? online.me?.bannerUrl || null
                  : (online.isOnline ? online.me?.bannerUrl : null) || customBanner
              }
              className="opacity-100"
              overlayClassName="bg-[#1a0f08]/58"
            />
            <PlayerAvatar name={playerName} photoUrl={playerAvatar} frameId={playerFrameId} size="xs" className="relative z-10" />
            <span className="relative z-10 truncate text-[11px] font-extrabold drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{playerName || "انت"}</span>
          </div>
          <div
            className={`relative flex min-w-0 items-center gap-1.5 overflow-hidden rounded-xl border px-2 py-1.5 transition ${
              turn === "bot" && !winner
                ? "border-[#d4503f] bg-[#462119]/90 shadow-lg shadow-black/40"
                : "border-[#6b472b]/65 bg-[#2f1e12]/90"
            }`}
          >
            <PlayerBannerBg
              src={online.isOnline ? online.opponent?.bannerUrl || null : null}
              className="opacity-100"
              overlayClassName="bg-[#1a0f08]/58"
            />
            <PlayerAvatar name={botName} photoUrl={botAvatar} isBot={!online.isOnline} size="xs" className="relative z-10" />
            <span className="relative z-10 truncate text-[11px] font-extrabold drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{botName}</span>
          </div>
        </div>
      </div>

      {/* Live final board area (shrinks smoothly to top half on game over) */}
      <div
        className="relative z-10 flex w-full max-w-[410px] flex-1 flex-col justify-start gap-2.5 overflow-hidden pt-2 origin-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          transform: isOver ? "translateY(-4vh) scale(0.76)" : "translateY(0) scale(1)",
        }}
      >
        <div className="loki-wood-board-frame rounded-[22px] p-4 text-center shadow-xl">
          <p className="text-[11px] font-bold text-[#e5cfa8]/80">
            {isOver
              ? "الرقم السري"
              : turn === "player"
                ? "دورك للتخمين"
                : `${botName} يخمن...`}
          </p>
          {isOver ? (
            <p className="mt-1 text-5xl font-black text-[#f5d28e] tabular-nums">{secret}</p>
          ) : (
            <p className="mt-1 text-base font-extrabold text-[#f2d4a3]">{hint}</p>
          )}

          {!isOver && (
            <div className="mt-3 flex gap-2">
              <input
                type="number"
                min={1}
                max={maxVal}
                value={input}
                disabled={turn !== "player"}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") submitPlayer();
                }}
                placeholder={`${low} - ${high}`}
                className="min-w-0 flex-1 rounded-xl border border-[#6b472b] bg-[#1f130a] px-3 py-2.5 text-center text-base font-black text-[#f6ead7] placeholder-[#a88d6e] outline-none focus:border-[#d7ab71] tabular-nums"
              />
              <button
                type="button"
                disabled={turn !== "player"}
                onClick={submitPlayer}
                className="loki-wood-btn-gold shrink-0 cursor-pointer rounded-xl px-5 py-2.5 text-xs font-black transition disabled:opacity-45 active:scale-95"
              >
                تخمين
              </button>
            </div>
          )}
        </div>

        {/* Recent guesses (last 4 shown cleanly) */}
        <div className={`space-y-1.5 overflow-y-auto px-0.5 ${isOver ? "max-h-[120px]" : "flex-1"}`}>
          {history.slice(0, isOver ? 3 : history.length).map((item, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#6b472b]/65 bg-[#2f1e12]/90 px-3 py-1.5 text-xs"
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <PlayerAvatar
                  name={item.name}
                  photoUrl={item.by === "player" ? playerAvatar : oppAvatar}
                  frameId={item.by === "player" ? playerFrameId : oppFrameId}
                  isBot={item.by === "bot" && !isOnline}
                  size="xs"
                />
                <span
                  className={`truncate font-extrabold ${
                    item.by === "player" ? "text-[#e5be79]" : "text-[#eb7f70]"
                  }`}
                >
                  {item.name}
                </span>
              </div>
              <span className="shrink-0 font-black text-[#f6ead7] tabular-nums">{item.guess}</span>
              <span className="shrink-0 text-[11px] font-bold text-[#e5cfa8]/85">{item.hint}</span>
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => reset()}
        className={`loki-wood-btn-dark relative z-20 flex w-full max-w-[410px] cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition active:scale-[0.985] ${
          isOver || isOnline ? "pointer-events-none translate-y-4 opacity-0" : "opacity-100"
        }`}
      >
        <RotateCcw className="h-3.5 w-3.5 text-[#d7ab71]" />
        <span>رقم جديد</span>
      </button>

      <SurrenderConfirmModal
        open={confirmSurrender}
        onCancel={() => setConfirmSurrender(false)}
        onConfirm={() => {
          setConfirmSurrender(false);
          setSurrendered(true);
          setWinner("bot");
          if (isOnline) online.forfeit();
        }}
      />

      {winner && (
        <GameEndScreen
          hasLiveShrunkBoard
          outcome={winner === "draw" ? "draw" : winner === "player" ? "win" : "loss"}
          reason={
            oppSurrendered
              ? `استسلم ${oppName}!`
              : surrendered
                ? "اخترت الاستسلام"
                : winner === "draw"
                  ? "انتهت المحاولات"
                  : winner === "player"
                    ? "خمنت الرقم الصحيح!"
                    : `سبقك ${oppName}!`
          }
          scoreText={`الرقم السري: ${secret}`}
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

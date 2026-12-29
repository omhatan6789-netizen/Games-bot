import { useCallback, useEffect, useMemo, useState } from "react";
import { Delete, Flag } from "lucide-react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useGameReward } from "../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../miniapp/PlayerAvatar";
import { createSeededRng } from "../../miniapp/seededRng";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";
import { WORDS_FIVE, WORDS_FOUR } from "./words";

type Difficulty = "سهل" | "متوسط" | "صعب";
type TileState = "green" | "green_purple" | "orange" | "yellow_purple" | "white";

function fold(s: string): string {
  return String(s || "")
    .normalize("NFKC")
    .replace(/ـ/g, "")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ة/g, "ه")
    .trim();
}

function norm(s: string): string {
  return fold(s).replace(/\s/g, "");
}

function computeFeedback(target: string, guess: string): TileState[] {
  const rawT = Array.from(target);
  const rawG = Array.from(guess);
  const t = Array.from(norm(target));
  const g = Array.from(norm(guess));
  const out: (TileState | null)[] = Array(t.length).fill(null);
  const left: (string | null)[] = t.slice();
  for (let i = 0; i < t.length; i++) {
    if (g[i] === t[i]) {
      out[i] = rawG[i] === rawT[i] ? "green" : "green_purple";
      left[i] = null;
    }
  }
  for (let i = 0; i < t.length; i++) {
    if (!out[i]) {
      const j = left.indexOf(g[i]);
      if (j < 0) out[i] = "white";
      else {
        out[i] = rawG[i] === rawT[j] ? "orange" : "yellow_purple";
        left[j] = null;
      }
    }
  }
  return out as TileState[];
}

function pickWord(difficulty: Difficulty, seed?: number): string {
  const rng = seed ? createSeededRng(seed) : Math.random;
  const pool =
    seed
      ? WORDS_FIVE
      : difficulty === "سهل"
        ? WORDS_FOUR
        : difficulty === "صعب"
          ? WORDS_FIVE
          : rng() < 0.5
            ? WORDS_FOUR
            : WORDS_FIVE;
  return pool[Math.floor(rng() * pool.length)];
}

const KB_ROWS = [
  ["ض", "ص", "ث", "ق", "ف", "غ", "ع", "ه", "خ", "ح", "ج", "د"],
  ["ش", "س", "ي", "ب", "ل", "ا", "ت", "ن", "م", "ك", "ط"],
  ["أ", "إ", "آ", "ء", "ؤ", "ئ", "ة", "ى", "و", "ر", "ز", "ذ", "ظ"],
];

function tileStyle(state: TileState): string {
  switch (state) {
    case "green":
      return "bg-[#2f8f4e] border-[#6ee799] text-white shadow-[0_2px_8px_rgba(47,143,78,0.45)]";
    case "green_purple":
      return "bg-[#2f8f4e] border-[#f4c66a] text-white shadow-[0_2px_8px_rgba(47,143,78,0.45)] ring-1 ring-[#f4c66a]/70";
    case "orange":
      return "bg-[#d99b26] border-[#fde68a] text-[#1c1004] shadow-[0_2px_8px_rgba(217,155,38,0.4)]";
    case "yellow_purple":
      return "bg-[#d99b26] border-[#a855f7]/80 text-[#1c1004] shadow-[0_2px_8px_rgba(217,155,38,0.35)]";
    default:
      return "bg-[#261f1b] border-[#3d322c] text-[#8d7f76]/75";
  }
}

function keyStyle(state?: TileState): string {
  switch (state) {
    case "green":
    case "green_purple":
      return "bg-[#2f8f4e] border-[#6ee799] text-white";
    case "orange":
    case "yellow_purple":
      return "bg-[#d99b26] border-[#fde68a] text-[#1c1004]";
    case "white":
      return "bg-[#1b1410] border-[#352a22] text-[#7a6b60] opacity-55";
    default:
      return "border-[#6b472b]/80 bg-[#3a2517] text-[#f6ead7] hover:bg-[#4b311d]";
  }
}

interface WordGuessGameProps {
  difficulty: Difficulty;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName?: string;
  botAvatar?: string | null;
  onExit: () => void;
}

export function WordGuessGame({
  difficulty,
  playerName,
  playerAvatar,
  playerFrameId,
  botName = "𝒍𝒐𝒌𝒊",
  botAvatar,
  onExit,
}: WordGuessGameProps) {
  const { customBanner } = useGameReward();
  const online = useOnlineMatch();
  const isOnline = online.isOnline;
  const oppName = isOnline ? online.opponent?.name || botName : botName;
  const oppAvatar = isOnline ? online.opponent?.photoUrl || botAvatar : botAvatar;
  const oppFrameId = isOnline ? online.opponent?.frameId || null : null;

  const maxAttempts = isOnline ? 6 : difficulty === "سهل" ? 7 : difficulty === "متوسط" ? 6 : 5;
  const [target, setTarget] = useState(() => pickWord(difficulty, isOnline ? online.seed : undefined));
  const [guesses, setGuesses] = useState<{ guess: string; fb: TileState[] }[]>([]);
  const [oppAttempts, setOppAttempts] = useState(0);
  const [current, setCurrent] = useState("");
  const [status, setStatus] = useState<"playing" | "won" | "lost">("playing");
  const [surrendered, setSurrendered] = useState(false);
  const [oppSurrendered, setOppSurrendered] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [notice, setNotice] = useState<string>("");
  const wordLen = useMemo(() => Array.from(norm(target)).length, [target]);

  const keyColors = useMemo(() => {
    const map: Record<string, TileState> = {};
    const rank: Record<TileState, number> = {
      white: 1,
      yellow_purple: 2,
      orange: 3,
      green_purple: 4,
      green: 5,
    };
    for (const row of guesses) {
      const chars = Array.from(row.guess);
      chars.forEach((ch, idx) => {
        const st = row.fb[idx];
        if (!map[ch] || rank[st] > rank[map[ch]]) map[ch] = st;
      });
    }
    return map;
  }, [guesses]);

  const reset = useCallback((nextSeed?: number) => {
    setTarget(pickWord(difficulty, isOnline ? (nextSeed ?? online.seed) : undefined));
    setGuesses([]);
    setOppAttempts(0);
    setCurrent("");
    setStatus("playing");
    setSurrendered(false);
    setOppSurrendered(false);
    setConfirmSurrender(false);
    setNotice("");
  }, [difficulty, isOnline, online.seed]);

  useEffect(() => {
    if (!isOnline) return;
    return online.subscribe((pkt) => {
      if (pkt.type === "rematch_start") {
        reset(pkt.seed);
        return;
      }
      if (pkt.type === "event" && pkt.event.kind === "progress") {
        const d = pkt.event.payload as { attempts?: number } | null;
        if (typeof d?.attempts === "number") setOppAttempts(d.attempts);
      } else if (pkt.type === "event" && pkt.event.kind === "win") {
        setStatus("lost");
        setNotice(`${oppName} عرف الكلمة قبلك!`);
      }
    });
  }, [isOnline, online, oppName, reset]);

  useEffect(() => {
    if (!isOnline || online.status !== "finished" || status !== "playing") return;
    if (online.winReason === "forfeit") {
      if (online.winnerSlot === online.mySlot) {
        setOppSurrendered(true);
        setStatus("won");
      } else {
        setSurrendered(true);
        setStatus("lost");
      }
    }
  }, [isOnline, online.status, online.winnerSlot, online.winReason, online.mySlot, status]);

  const submit = useCallback(() => {
    if (status !== "playing") return;
    const len = Array.from(norm(current)).length;
    if (len !== wordLen) {
      setNotice(`اكتب كلمة من ${wordLen} أحرف`);
      return;
    }
    setNotice("");
    const fb = computeFeedback(target, current);
    const nextGuesses = [...guesses, { guess: current, fb }];
    setGuesses(nextGuesses);
    setCurrent("");
    if (norm(current) === norm(target)) {
      setStatus("won");
      if (isOnline) {
        online.sendMove("win", { attempts: nextGuesses.length });
        online.sendFinish(online.mySlot, `عرف الكلمة في ${nextGuesses.length} محاولات`);
      }
    } else {
      if (isOnline) {
        online.sendMove("progress", { attempts: nextGuesses.length });
      }
      if (nextGuesses.length >= maxAttempts) {
        setStatus("lost");
      }
    }
  }, [status, current, wordLen, target, guesses, maxAttempts, isOnline, online]);

  const addChar = useCallback((ch: string) => {
    if (status !== "playing") return;
    setCurrent((prev) => (Array.from(prev).length >= wordLen ? prev : prev + ch));
    setNotice("");
  }, [status, wordLen]);

  const removeChar = useCallback(() => {
    if (status !== "playing") return;
    setCurrent((prev) => Array.from(prev).slice(0, -1).join(""));
  }, [status]);

  // Allow hardware keyboard typing on desktop as well
  useEffect(() => {
    if (status !== "playing" || confirmSurrender) return;
    const validKeys = new Set(KB_ROWS.flat());
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Enter") {
        e.preventDefault();
        submit();
      } else if (e.key === "Backspace") {
        e.preventDefault();
        removeChar();
      } else if (validKeys.has(e.key)) {
        e.preventDefault();
        addChar(e.key);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [status, confirmSurrender, submit, removeChar, addChar]);

  const isOver = status !== "playing";

  // Keep every row (5, 6, or 7) 100% visible above the keyboard on all screen heights.
  const tileMaxHeight = `clamp(32px, calc((100dvh - 335px) / ${maxAttempts}), 48px)`;
  const boardMaxWidth = wordLen === 4 ? "max-w-[236px]" : "max-w-[288px]";

  return (
    <div
      className="loki-wood-bg dark relative flex h-dvh w-full flex-col items-center overflow-hidden px-2.5 pb-2.5 pt-2 text-[#f6ead7]"
      dir="rtl"
    >
      {/* Top HUD */}
      <div
        className={`relative z-20 w-full max-w-[420px] shrink-0 space-y-1.5 transition-all duration-500 ${
          isOver ? "pointer-events-none -translate-y-4 opacity-0" : "opacity-100"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setConfirmSurrender(true)}
            className="loki-wood-btn-dark flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold active:scale-95"
          >
            <Flag className="h-3.5 w-3.5 text-[#d7ab71]" />
            <span>استسلام</span>
          </button>
          <span className="rounded-full border border-[#c99c62]/40 bg-[#2f1e12]/90 px-3 py-1 text-[11px] font-extrabold text-[#f2d4a3] tabular-nums">
            {wordLen} أحرف · {guesses.length}/{maxAttempts}
          </span>
        </div>

        {/* Compact Player vs Opponent avatars */}
        <div className="flex items-center justify-between gap-2">
          <div className="relative flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden rounded-xl border border-[#c99c62]/45 bg-[#2f1e12]/90 px-2 py-1">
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
            <PlayerAvatar name={playerName} photoUrl={playerAvatar} frameId={playerFrameId} size="xs" className="relative z-10 !h-7 !w-7" />
            <span className="relative z-10 truncate text-[11px] font-extrabold drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{playerName || "انت"}</span>
          </div>
          <span className="shrink-0 text-[9px] font-black text-[#d7ab71]">VS</span>
          <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5 rounded-xl border border-[#6b472b]/70 bg-[#2f1e12]/90 px-2 py-1">
            {isOnline && (
              <span className="shrink-0 text-[10px] font-bold text-[#e5cfa8]/80 tabular-nums">
                {oppAttempts}/{maxAttempts}
              </span>
            )}
            <span className="truncate text-[11px] font-extrabold text-[#eb998d]">{oppName}</span>
            <PlayerAvatar name={oppName} photoUrl={oppAvatar} frameId={oppFrameId} isBot={!isOnline} size="xs" className="!h-7 !w-7" />
          </div>
        </div>

        {/* Color Legend with actual tile swatches */}
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] font-bold text-[#f2e2c8]/90">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[3px] border border-[#6ee799] bg-[#2f8f4e]" />
            <span>صحيح</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[3px] border border-[#fde68a] bg-[#d99b26]" />
            <span>بمكان آخر</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[3px] border border-[#52433a] bg-[#261f1b]" />
            <span>غير موجود</span>
          </span>
        </div>

        {/* Fixed-height notice slot so layout never jumps */}
        <div className="flex h-4 items-center justify-center">
          {notice && (
            <p className="text-center text-[11px] font-extrabold text-[#f5cb7b]">{notice}</p>
          )}
        </div>
      </div>

      {/* Board Area — takes remaining height between HUD and Keyboard with ZERO overlap */}
      <div className="relative z-10 flex min-h-0 w-full flex-1 items-center justify-center py-1">
        <div
          className={`loki-wood-board-frame flex w-full ${boardMaxWidth} flex-col gap-1 rounded-[20px] p-2 origin-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]`}
          style={{
            transform: isOver ? "translateY(-18vh) scale(0.62)" : "translateY(0) scale(1)",
          }}
        >
          {Array.from({ length: maxAttempts }).map((_, rowIdx) => {
            const past = guesses[rowIdx];
            const isCurrent = rowIdx === guesses.length && status === "playing";
            const chars = past
              ? Array.from(past.guess)
              : isCurrent
                ? Array.from(current)
                : [];
            return (
              <div
                key={rowIdx}
                className="grid gap-1"
                style={{ gridTemplateColumns: `repeat(${wordLen}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: wordLen }).map((_, colIdx) => {
                  const ch = chars[colIdx] || "";
                  const st = past?.fb[colIdx];
                  const isActiveCell = isCurrent && colIdx === chars.length;
                  return (
                    <div
                      key={colIdx}
                      style={{ height: tileMaxHeight }}
                      className={`flex items-center justify-center rounded-lg border-2 text-lg font-black leading-none transition-colors ${
                        st
                          ? tileStyle(st)
                          : ch
                            ? "border-[#e5be79] bg-[#4b311d] text-[#f6ead7]"
                            : isActiveCell
                              ? "border-[#c99c62]/90 bg-[#2a190c] text-transparent"
                              : "border-[#543620] bg-[#1b1008] text-transparent"
                      }`}
                    >
                      {ch || "·"}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Arabic Keyboard in normal flex flow — NEVER overlaps the board */}
      <div
        className={`relative z-20 w-full max-w-[430px] shrink-0 space-y-1 pt-1 transition-all duration-500 ${
          isOver ? "pointer-events-none translate-y-4 opacity-0" : "opacity-100"
        }`}
      >
        {KB_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="flex justify-center gap-[3px]">
            {row.map((ch) => {
              const st = keyColors[ch];
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => addChar(ch)}
                  className={`flex h-9 min-w-0 flex-1 cursor-pointer items-center justify-center rounded-lg border text-[13px] font-extrabold transition active:scale-90 ${keyStyle(st)}`}
                >
                  {ch}
                </button>
              );
            })}
          </div>
        ))}
        <div className="flex gap-2 pt-1">
          <button
            type="button"
            disabled={Array.from(norm(current)).length !== wordLen}
            onClick={submit}
            className="loki-wood-btn-gold flex-1 cursor-pointer rounded-xl py-2.5 text-sm font-black transition active:scale-95 disabled:opacity-55"
          >
            إرسال التخمين ({Array.from(norm(current)).length}/{wordLen})
          </button>
          <button
            type="button"
            onClick={removeChar}
            aria-label="حذف"
            className="loki-wood-btn-dark flex w-14 cursor-pointer items-center justify-center rounded-xl active:scale-95"
          >
            <Delete className="h-5 w-5 text-[#f2d4a3]" />
          </button>
        </div>
      </div>

      <SurrenderConfirmModal
        open={confirmSurrender}
        onCancel={() => setConfirmSurrender(false)}
        onConfirm={() => {
          setConfirmSurrender(false);
          setSurrendered(true);
          setStatus("lost");
          if (isOnline) online.forfeit();
        }}
      />

      {isOver && (
        <GameEndScreen
          hasLiveShrunkBoard
          outcome={status === "won" ? "win" : "loss"}
          reason={
            oppSurrendered
              ? `استسلم ${oppName}!`
              : surrendered
                ? "اخترت الاستسلام"
                : status === "won"
                  ? `عرفت الكلمة في ${guesses.length} محاولات`
                  : notice || "انتهت المحاولات"
          }
          scoreText={`الكلمة: ${target}`}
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

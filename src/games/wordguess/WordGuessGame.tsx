import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Delete, Flag, Trophy } from "lucide-react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useGameReward } from "../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../miniapp/PlayerAvatar";
import { PlayerBannerBg } from "../../miniapp/PlayerBannerBg";
import { createSeededRng } from "../../miniapp/seededRng";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";
import { WORDS_FIVE, WORDS_FOUR } from "./words";

type Difficulty = "سهل" | "متوسط" | "صعب";
type TileState = "green" | "green_purple" | "orange" | "yellow_purple" | "white";

const TOTAL_ROUNDS = 7;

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

function pickWordForRound(difficulty: Difficulty, roundNum: number, seed?: number): string {
  const rng = seed ? createSeededRng(seed + roundNum * 977 + 13) : Math.random;
  // Randomly mix 4-letter and 5-letter words across all 7 rounds.
  const useFour =
    seed || difficulty === "متوسط"
      ? rng() < 0.5
      : difficulty === "سهل"
        ? rng() < 0.7
        : rng() < 0.35;
  const pool = useFour ? WORDS_FOUR : WORDS_FIVE;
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

  const activePlayers = useMemo(() => {
    if (!isOnline) return [];
    return online.players
      .map((p, idx) => (p ? { ...p, slot: idx } : null))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [isOnline, online.players]);

  const mySlot = online.myIndex;
  const maxAttempts = isOnline ? 6 : difficulty === "سهل" ? 7 : difficulty === "متوسط" ? 6 : 5;

  const [seedBase, setSeedBase] = useState(() => (isOnline ? online.seed : 0));
  const [roundNum, setRoundNum] = useState(1);
  const [target, setTarget] = useState(() =>
    pickWordForRound(difficulty, 1, isOnline ? online.seed : undefined)
  );
  const [guesses, setGuesses] = useState<{ guess: string; fb: TileState[] }[]>([]);
  const [current, setCurrent] = useState("");
  const [roundState, setRoundState] = useState<"playing" | "round_over">("playing");
  const [matchOver, setMatchOver] = useState(false);
  const [scoresBySlot, setScoresBySlot] = useState<Record<number, number>>({});
  const [attemptsBySlot, setAttemptsBySlot] = useState<Record<number, number>>({});
  const [botScore, setBotScore] = useState(0);
  const [surrendered, setSurrendered] = useState(false);
  const [oppSurrendered, setOppSurrendered] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [notice, setNotice] = useState<string>("");

  const nextRoundTimerRef = useRef<number | null>(null);
  const wordLen = useMemo(() => Array.from(norm(target)).length, [target]);

  const clearTimer = useCallback(() => {
    if (nextRoundTimerRef.current !== null) {
      window.clearTimeout(nextRoundTimerRef.current);
      nextRoundTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const startRound = useCallback(
    (nextRound: number, sBase: number) => {
      clearTimer();
      setRoundNum(nextRound);
      setTarget(pickWordForRound(difficulty, nextRound, isOnline ? sBase : undefined));
      setGuesses([]);
      setCurrent("");
      setRoundState("playing");
      setAttemptsBySlot({});
      setNotice("");
    },
    [clearTimer, difficulty, isOnline]
  );

  const scheduleAdvance = useCallback(
    (currentRound: number, sBase: number, delayMs = 1750) => {
      clearTimer();
      nextRoundTimerRef.current = window.setTimeout(() => {
        if (currentRound >= TOTAL_ROUNDS) {
          setMatchOver(true);
        } else {
          startRound(currentRound + 1, sBase);
        }
      }, delayMs);
    },
    [clearTimer, startRound]
  );

  const reset = useCallback(
    (nextSeed?: number) => {
      clearTimer();
      const s = isOnline ? (nextSeed ?? online.seed) : 0;
      setSeedBase(s);
      setScoresBySlot({});
      setBotScore(0);
      setMatchOver(false);
      setSurrendered(false);
      setOppSurrendered(false);
      setConfirmSurrender(false);
      startRound(1, s);
    },
    [clearTimer, isOnline, online.seed, startRound]
  );

  const onlineRef = useRef(online);
  onlineRef.current = online;
  const roundNumRef = useRef(roundNum);
  roundNumRef.current = roundNum;
  const roundStateRef = useRef(roundState);
  roundStateRef.current = roundState;
  const seedBaseRef = useRef(seedBase);
  seedBaseRef.current = seedBase;
  const targetRef = useRef(target);
  targetRef.current = target;
  const scheduleAdvanceRef = useRef(scheduleAdvance);
  scheduleAdvanceRef.current = scheduleAdvance;

  // Keep seed synced once server provides room seed.
  useEffect(() => {
    if (!isOnline || !online.seed) return;
    if (online.seed !== seedBase && roundNum === 1 && guesses.length === 0 && Object.keys(scoresBySlot).length === 0) {
      setSeedBase(online.seed);
      setTarget(pickWordForRound(difficulty, 1, online.seed));
    }
  }, [isOnline, online.seed, seedBase, roundNum, guesses.length, scoresBySlot, difficulty]);

  useEffect(() => {
    if (!isOnline) return;
    return onlineRef.current.subscribe((pkt) => {
      if (pkt.type === "rematch_start") {
        reset(pkt.seed);
        return;
      }
      if (pkt.type === "event") {
        if (pkt.event.kind === "progress") {
          const d = pkt.event.payload as { attempts?: number; roundNum?: number } | null;
          if (d && d.roundNum === roundNumRef.current && typeof d.attempts === "number") {
            setAttemptsBySlot((prev) => ({
              ...prev,
              [pkt.event.fromSlot]: d.attempts!,
            }));
          }
        } else if (pkt.event.kind === "round_win") {
          if (!pkt.isReplay && pkt.event.fromSlot === onlineRef.current.myIndex) return;
          const d = pkt.event.payload as { roundNum?: number; winnerName?: string } | null;
          if (!d || d.roundNum !== roundNumRef.current) return;
          if (roundStateRef.current === "round_over") return;
          setRoundState("round_over");
          setScoresBySlot((prev) => ({
            ...prev,
            [pkt.event.fromSlot]: (prev[pkt.event.fromSlot] || 0) + 1,
          }));
          setNotice(
            `${d.winnerName || "لاعب"} عرف الكلمة: ${targetRef.current}`
          );
          scheduleAdvanceRef.current(roundNumRef.current, seedBaseRef.current, 1850);
        }
      }
    });
  }, [isOnline, reset]);

  useEffect(() => {
    if (!isOnline || online.status !== "finished" || matchOver) return;
    if (online.winReason === "forfeit") {
      if (online.winnerSlot === mySlot) {
        setOppSurrendered(true);
      } else {
        setSurrendered(true);
      }
      setMatchOver(true);
    }
  }, [isOnline, online.status, online.winnerSlot, online.winReason, mySlot, matchOver]);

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
      Array.from(row.guess).forEach((ch, idx) => {
        const st = row.fb[idx];
        if (!map[ch] || rank[st] > rank[map[ch]]) map[ch] = st;
      });
    }
    return map;
  }, [guesses]);

  const submit = useCallback(() => {
    if (matchOver || roundState !== "playing" || online.isSpectator) return;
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
      setRoundState("round_over");
      setScoresBySlot((prev) => ({
        ...prev,
        [mySlot]: (prev[mySlot] || 0) + 1,
      }));
      setNotice(`أحسنت! الكلمة: ${target}`);
      if (isOnline) {
        online.sendMove("round_win", {
          roundNum,
          winnerName: playerName,
          attempts: nextGuesses.length,
        });
      }
      scheduleAdvance(roundNum, seedBase, 1650);
    } else {
      if (isOnline) {
        online.sendMove("progress", { roundNum, attempts: nextGuesses.length });
      }
      setAttemptsBySlot((prev) => ({ ...prev, [mySlot]: nextGuesses.length }));
      if (nextGuesses.length >= maxAttempts) {
        setRoundState("round_over");
        if (!isOnline) {
          setBotScore((b) => b + 1);
        }
        setNotice(`انتهت المحاولات — الكلمة: ${target}`);
        scheduleAdvance(roundNum, seedBase, 1950);
      }
    }
  }, [
    matchOver,
    roundState,
    online,
    current,
    wordLen,
    target,
    guesses,
    mySlot,
    isOnline,
    roundNum,
    playerName,
    seedBase,
    scheduleAdvance,
    maxAttempts,
  ]);

  const addChar = useCallback(
    (ch: string) => {
      if (matchOver || roundState !== "playing" || online.isSpectator) return;
      setCurrent((prev) => (Array.from(prev).length >= wordLen ? prev : prev + ch));
      setNotice("");
    },
    [matchOver, roundState, online.isSpectator, wordLen]
  );

  const removeChar = useCallback(() => {
    if (matchOver || roundState !== "playing" || online.isSpectator) return;
    setCurrent((prev) => Array.from(prev).slice(0, -1).join(""));
  }, [matchOver, roundState, online.isSpectator]);

  useEffect(() => {
    if (matchOver || roundState !== "playing" || confirmSurrender) return;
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
  }, [matchOver, roundState, confirmSurrender, submit, removeChar, addChar]);

  const myScore = scoresBySlot[mySlot] || 0;

  // Determine overall winner across up to 8 players (or vs bot).
  const rankedOnline = useMemo(() => {
    if (!isOnline) return [];
    return activePlayers
      .map((p) => ({
        ...p,
        score: scoresBySlot[p.slot] || 0,
        attempts: attemptsBySlot[p.slot] || 0,
      }))
      .sort((a, b) => b.score - a.score);
  }, [isOnline, activePlayers, scoresBySlot, attemptsBySlot]);

  const topOnline = rankedOnline[0];
  const oppScore = isOnline
    ? (rankedOnline.find((p) => p.slot !== mySlot)?.score ?? 0)
    : botScore;
  const displayOppName = isOnline
    ? (topOnline && topOnline.slot !== mySlot
        ? topOnline.name
        : online.opponent?.name || botName)
    : botName;
  const displayOppAvatar = isOnline
    ? (topOnline && topOnline.slot !== mySlot
        ? topOnline.photoUrl
        : online.opponent?.photoUrl || botAvatar)
    : botAvatar;
  const displayOppFrame = isOnline
    ? (topOnline && topOnline.slot !== mySlot
        ? topOnline.frameId
        : online.opponent?.frameId || null)
    : null;

  const endOutcome: "win" | "loss" | "draw" = oppSurrendered
    ? "win"
    : surrendered
      ? "loss"
      : isOnline
        ? topOnline && rankedOnline.filter((p) => p.score === topOnline.score).length > 1
          ? "draw"
          : topOnline?.slot === mySlot
            ? "win"
            : "loss"
        : myScore > botScore
          ? "win"
          : myScore < botScore
            ? "loss"
            : "draw";

  const tileMaxHeight = `clamp(30px, calc((100dvh - 355px) / ${maxAttempts}), 46px)`;
  const boardMaxWidth = wordLen === 4 ? "max-w-[236px]" : "max-w-[288px]";

  return (
    <div
      className="loki-wood-bg dark relative flex h-dvh w-full flex-col items-center overflow-hidden px-2.5 pb-2.5 pt-2 text-[#f6ead7]"
      dir="rtl"
    >
      {/* Top HUD */}
      <div
        className={`relative z-20 w-full max-w-[430px] shrink-0 space-y-1.5 transition-all duration-500 ${
          matchOver ? "pointer-events-none -translate-y-4 opacity-0" : "opacity-100"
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

          <span className="rounded-full border border-[#d7ab71]/55 bg-[#3b2514]/95 px-3 py-1 text-[11px] font-black text-[#ffe3a3] tabular-nums">
            الجولة {roundNum}/{TOTAL_ROUNDS} · {wordLen} أحرف
          </span>
        </div>

        {/* Multi-player FFA Scoreboard (supports up to 8 players) */}
        {isOnline && activePlayers.length > 2 ? (
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {rankedOnline.map((p, idx) => {
              const pBanner =
                online.players[p.slot]?.bannerUrl ||
                (!online.isSpectator && p.slot === online.myIndex ? customBanner : null);
              return (
                <div
                  key={p.slot}
                  className={`relative flex shrink-0 items-center gap-1.5 overflow-hidden rounded-xl border px-2 py-1 ${
                    p.slot === mySlot
                      ? "border-[#d7ab71] bg-[#4b311d]/95"
                      : "border-[#6b472b]/65 bg-[#2a190e]/90"
                  }`}
                >
                  <PlayerBannerBg src={pBanner} className="opacity-100" overlayClassName="bg-[#1a0f08]/58" />
                  {idx === 0 && p.score > 0 && (
                    <Trophy className="relative z-10 h-3 w-3 text-amber-300" />
                  )}
                  <PlayerAvatar
                    name={p.name}
                    photoUrl={p.photoUrl}
                    frameId={p.frameId}
                    size="xs"
                    className="relative z-10 !h-6 !w-6"
                  />
                  <div className="relative z-10 min-w-0 leading-none">
                    <span className="block max-w-[60px] truncate text-[10px] font-extrabold drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">
                      {p.name}
                    </span>
                    <span className="text-[9px] font-bold text-[#e5be79] tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">
                      {p.score} ن · {p.attempts}/{maxAttempts}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <div className="relative flex min-w-0 flex-1 items-center justify-between gap-1.5 overflow-hidden rounded-xl border border-[#c99c62]/45 bg-[#2f1e12]/90 px-2 py-1">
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
                <PlayerAvatar name={playerName} photoUrl={playerAvatar} frameId={playerFrameId} size="xs" className="!h-7 !w-7" />
                <span className="truncate text-[11px] font-extrabold drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{playerName || "انت"}</span>
              </div>
              <span className="relative z-10 shrink-0 text-sm font-black text-[#f2cb8b] tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{myScore}</span>
            </div>
            <span className="shrink-0 text-[9px] font-black text-[#d7ab71]">VS</span>
            <div className="relative flex min-w-0 flex-1 items-center justify-between gap-1.5 overflow-hidden rounded-xl border border-[#6b472b]/70 bg-[#2f1e12]/90 px-2 py-1">
              <PlayerBannerBg
                src={isOnline ? online.opponent?.bannerUrl || null : null}
                className="opacity-100"
                overlayClassName="bg-[#1a0f08]/58"
              />
              <span className="relative z-10 shrink-0 text-sm font-black text-[#eb998d] tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{oppScore}</span>
              <div className="relative z-10 flex min-w-0 items-center gap-1.5">
                <span className="truncate text-[11px] font-extrabold text-[#eb998d] drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{displayOppName}</span>
                <PlayerAvatar name={displayOppName} photoUrl={displayOppAvatar} frameId={displayOppFrame} isBot={!isOnline} size="xs" className="!h-7 !w-7" />
              </div>
            </div>
          </div>
        )}

        {/* Color Legend */}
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

        <div className="flex h-4 items-center justify-center">
          {notice && (
            <p className="text-center text-[11px] font-extrabold text-[#f5cb7b]">{notice}</p>
          )}
        </div>
      </div>

      {/* Board Area */}
      <div className="relative z-10 flex min-h-0 w-full flex-1 items-center justify-center py-1">
        <div
          className={`loki-wood-board-frame flex w-full ${boardMaxWidth} flex-col gap-1 rounded-[20px] p-2 origin-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]`}
          style={{
            transform: matchOver ? "translateY(-18vh) scale(0.62)" : "translateY(0) scale(1)",
          }}
        >
          {Array.from({ length: maxAttempts }).map((_, rowIdx) => {
            const past = guesses[rowIdx];
            const isCurrent = rowIdx === guesses.length && roundState === "playing" && !matchOver;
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

      {/* Arabic Keyboard */}
      <div
        className={`relative z-20 w-full max-w-[430px] shrink-0 space-y-1 pt-1 transition-all duration-500 ${
          matchOver ? "pointer-events-none translate-y-4 opacity-0" : "opacity-100"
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
            disabled={Array.from(norm(current)).length !== wordLen || roundState !== "playing"}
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
          setMatchOver(true);
          if (isOnline) online.forfeit();
        }}
      />

      {matchOver && (
        <GameEndScreen
          hasLiveShrunkBoard
          outcome={endOutcome}
          reason={
            oppSurrendered
              ? `استسلم ${displayOppName}!`
              : surrendered
                ? "اخترت الاستسلام"
                : endOutcome === "win"
                  ? `تصدّرت الجولات الـ ${TOTAL_ROUNDS} بـ ${myScore} نقطة!`
                  : endOutcome === "draw"
                    ? `تعادل بعد ${TOTAL_ROUNDS} جولات`
                    : `انتهت الجولات الـ ${TOTAL_ROUNDS} — فاز ${displayOppName}`
          }
          scoreText={`${myScore} - ${oppScore}`}
          playerName={playerName || "انت"}
          playerAvatar={playerAvatar}
          playerFrameId={playerFrameId}
          botName={displayOppName}
          botAvatar={displayOppAvatar}
          botFrameId={displayOppFrame}
          onRematch={() => reset()}
          onExit={onExit}
        />
      )}
    </div>
  );
}

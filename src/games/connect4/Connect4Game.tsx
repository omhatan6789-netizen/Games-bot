import { useCallback, useEffect, useRef, useState } from "react";
import { Flag, Volume2, VolumeX } from "lucide-react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useGameReward } from "../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../miniapp/PlayerAvatar";
import { PlayerBannerBg } from "../../miniapp/PlayerBannerBg";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";
import { getDiscById } from "../../miniapp/shopCatalog";

type Difficulty = "سهل" | "متوسط" | "صعب";
const R = 6;
const C = 7;
const ORDER = [3, 2, 4, 1, 5, 0, 6];
const TURN_SECONDS = 15;

function emptyBoard(): number[][] {
  return Array.from({ length: R }, () => Array(C).fill(0));
}

function legalCols(b: number[][]): number[] {
  return ORDER.filter((c) => b[0][c] === 0);
}

function dropPiece(b: number[][], col: number, piece: number): number {
  for (let r = R - 1; r >= 0; r--) {
    if (b[r][col] === 0) {
      b[r][col] = piece;
      return r;
    }
  }
  return -1;
}

function getDropRow(b: number[][], col: number): number {
  for (let r = R - 1; r >= 0; r--) {
    if (b[r][col] === 0) return r;
  }
  return -1;
}

function findWin(b: number[][], piece: number): [number, number][] | null {
  const dirs: [number, number][] = [
    [0, 1],
    [1, 0],
    [1, 1],
    [-1, 1],
  ];
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      if (b[r][c] !== piece) continue;
      for (const [dr, dc] of dirs) {
        const cells: [number, number][] = [];
        for (let i = 0; i < 4; i++) {
          const nr = r + dr * i;
          const nc = c + dc * i;
          if (nr < 0 || nr >= R || nc < 0 || nc >= C || b[nr][nc] !== piece) break;
          cells.push([nr, nc]);
        }
        if (cells.length === 4) return cells;
      }
    }
  }
  return null;
}

function windowScore(w: number[], p: number): number {
  const o = p === 1 ? 2 : 1;
  const mine = w.filter((x) => x === p).length;
  const opp = w.filter((x) => x === o).length;
  const empty = w.filter((x) => x === 0).length;
  if (mine === 4) return 10000;
  if (mine === 3 && empty === 1) return 100;
  if (mine === 2 && empty === 2) return 12;
  if (opp === 3 && empty === 1) return -130;
  if (opp === 2 && empty === 2) return -10;
  return 0;
}

function evaluateBoard(b: number[][]): number {
  let s = b.reduce((a, row) => a + (row[3] === 2 ? 7 : 0), 0);
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C - 3; c++) s += windowScore(b[r].slice(c, c + 4), 2);
  }
  for (let c = 0; c < C; c++) {
    for (let r = 0; r < R - 3; r++) {
      s += windowScore(Array.from({ length: 4 }, (_, i) => b[r + i][c]), 2);
    }
  }
  for (let r = 0; r < R - 3; r++) {
    for (let c = 0; c < C - 3; c++) {
      s += windowScore(Array.from({ length: 4 }, (_, i) => b[r + i][c + i]), 2);
    }
  }
  for (let r = 3; r < R; r++) {
    for (let c = 0; c < C - 3; c++) {
      s += windowScore(Array.from({ length: 4 }, (_, i) => b[r - i][c + i]), 2);
    }
  }
  return s;
}

function minimax(
  b: number[][],
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean
): [number | null, number] {
  const valid = legalCols(b);
  if (findWin(b, 2)) return [null, 1e7 + depth];
  if (findWin(b, 1)) return [null, -1e7 - depth];
  if (!valid.length || depth === 0) return [null, evaluateBoard(b)];

  let best = maximizing ? -Infinity : Infinity;
  let choice = valid[0];
  for (const col of valid) {
    const copy = b.map((row) => row.slice());
    dropPiece(copy, col, maximizing ? 2 : 1);
    const score = minimax(copy, depth - 1, alpha, beta, !maximizing)[1];
    if ((maximizing && score > best) || (!maximizing && score < best)) {
      best = score;
      choice = col;
    }
    if (maximizing) alpha = Math.max(alpha, best);
    else beta = Math.min(beta, best);
    if (alpha >= beta) break;
  }
  return [choice, best];
}

function scoreColumns(b: number[][], depth: number): Array<{ col: number; score: number }> {
  const valid = legalCols(b);
  const results: Array<{ col: number; score: number }> = [];
  for (const col of valid) {
    const copy = b.map((row) => row.slice());
    dropPiece(copy, col, 2);
    const score =
      depth <= 1
        ? findWin(copy, 2)
          ? 1e7
          : evaluateBoard(copy)
        : minimax(copy, depth - 1, -Infinity, Infinity, false)[1];
    results.push({ col, score });
  }
  results.sort((a, b2) => b2.score - a.score);
  return results;
}

function pickBotCol(b: number[][], difficulty: Difficulty): number | null {
  const valid = legalCols(b);
  if (!valid.length) return null;

  // Always take an immediate winning move if available.
  for (const col of valid) {
    const copy = b.map((row) => row.slice());
    dropPiece(copy, col, 2);
    if (findWin(copy, 2)) return col;
  }

  // Check opponent immediate winning threats.
  const urgentBlock = valid.find((col) => {
    const copy = b.map((row) => row.slice());
    dropPiece(copy, col, 1);
    return Boolean(findWin(copy, 1));
  });

  if (difficulty === "سهل") {
    // Blocks obvious threats most of the time so it isn't a free win, yet still leaves openings.
    if (urgentBlock !== undefined && Math.random() < 0.65) {
      return urgentBlock;
    }
    const ranked = scoreColumns(b, 1);
    const pool = ranked.slice(0, Math.min(4, ranked.length));
    // Bias softly toward decent moves instead of purely random edge drops.
    const r = Math.random();
    if (r < 0.38) return pool[0].col;
    if (pool.length > 1 && r < 0.72) return pool[1].col;
    return pool[Math.floor(Math.random() * pool.length)].col;
  }

  if (urgentBlock !== undefined) return urgentBlock;

  if (difficulty === "متوسط") {
    // Looks 2 plies ahead — solid tactics, occasionally misses deeper forks.
    const ranked = scoreColumns(b, 2);
    if (ranked.length === 1) return ranked[0].col;
    const safePool = ranked.filter((c) => c.score > -1e6);
    const pool = safePool.length > 0 ? safePool : ranked;
    const r = Math.random();
    if (r < 0.62) return pool[0].col;
    if (pool.length > 1 && r < 0.90) return pool[1].col;
    return pool[Math.min(2, pool.length - 1)].col;
  }

  // صعب: Strong depth-5 search with a subtle imperfection (~14%) on non-lethal moves so it's tough but beatable.
  const ranked = scoreColumns(b, 5);
  if (ranked.length <= 1) return ranked[0]?.col ?? valid[0];
  const best = ranked[0];
  const second = ranked[1];
  if (
    best.score < 1e6 &&
    second.score > -1e6 &&
    best.score - second.score <= 95 &&
    Math.random() < 0.14
  ) {
    return second.col;
  }
  return best.col;
}

/** Soft, muted wooden Connect 4 sound effects */
function playWoodTick(ctx: AudioContext | null, muted: boolean) {
  if (!ctx || muted) return;
  try {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.025);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(700, t);
    gain.gain.setValueAtTime(0.022, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.03);
  } catch {}
}

function playWoodDrop(ctx: AudioContext | null, muted: boolean) {
  if (!ctx || muted) return;
  try {
    const t = ctx.currentTime;
    // Single soft hollow wooden tap on landing
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(195, t);
    osc.frequency.exponentialRampToValueAtTime(82, t + 0.085);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(460, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.11, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  } catch {}
}

function playEndChime(ctx: AudioContext | null, muted: boolean, won: boolean) {
  if (!ctx || muted) return;
  try {
    const notes = won ? [392, 523.25, 659.25] : [330, 261.63];
    notes.forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.07, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  } catch {}
}

/** Realistic carved ribbed wooden Connect 4 disc matching the video */
function WoodenDisc({
  side,
  equippedImg,
  equippedName,
  className = "",
}: {
  side: 1 | 2;
  equippedImg?: string | null;
  equippedName?: string;
  className?: string;
}) {
  if (equippedImg) {
    return (
      <img
        src={equippedImg}
        alt={equippedName || "قرص"}
        className={`h-full w-full rounded-full object-cover shadow-[0_3px_6px_rgba(0,0,0,0.42)] ring-1 ring-black/25 ${className}`}
      />
    );
  }

  const isRed = side === 1;
  return (
    <div
      className={`relative h-full w-full rounded-full shadow-[0_3px_5px_rgba(0,0,0,0.42),inset_0_1px_1px_rgba(255,255,255,0.28),inset_0_-2px_4px_rgba(0,0,0,0.4)] ${className}`}
      style={{
        background: isRed
          ? "repeating-linear-gradient(12deg, rgba(80,10,6,0.16) 0px, rgba(80,10,6,0.16) 2px, transparent 2px, transparent 6px), radial-gradient(circle at 34% 28%, #e45242 0%, #c03227 54%, #821b14 100%)"
          : "repeating-linear-gradient(12deg, rgba(8,22,58,0.18) 0px, rgba(8,22,58,0.18) 2px, transparent 2px, transparent 6px), radial-gradient(circle at 34% 28%, #4778c8 0%, #24509a 56%, #132e63 100%)",
      }}
    >
      {/* Concentric lathe-turned ridges matching the video discs */}
      <div
        className="absolute inset-[13%] rounded-full border"
        style={{
          borderColor: isRed ? "rgba(255,190,175,0.3)" : "rgba(175,210,255,0.3)",
          boxShadow: "inset 0 1px 2px rgba(0,0,0,0.35), 0 1px 0 rgba(255,255,255,0.12)",
        }}
      />
      <div
        className="absolute inset-[28%] rounded-full border"
        style={{
          borderColor: isRed ? "rgba(70,8,4,0.42)" : "rgba(8,20,56,0.42)",
          boxShadow: "inset 0 1px 2px rgba(0,0,0,0.3)",
        }}
      />
    </div>
  );
}

interface DroppingDisc {
  col: number;
  targetRow: number;
  piece: 1 | 2;
  started: boolean;
}

interface Connect4GameProps {
  difficulty: Difficulty;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName?: string;
  botAvatar?: string | null;
  equippedDiscId?: string | null;
  onExit: () => void;
}

export function Connect4Game({
  difficulty,
  playerName,
  playerAvatar,
  playerFrameId,
  botName = "𝒍𝒐𝒌𝒊",
  botAvatar,
  equippedDiscId,
  onExit,
}: Connect4GameProps) {
  const { customBanner } = useGameReward();
  const online = useOnlineMatch();
  const isOnline = online.isOnline;
  const oppName = isOnline ? online.opponent?.name || botName : botName;
  const oppAvatar = isOnline ? online.opponent?.photoUrl || botAvatar : botAvatar;
  const oppFrameId = isOnline ? online.opponent?.frameId || null : null;
  const [board, setBoard] = useState<number[][]>(emptyBoard);
  const [turn, setTurn] = useState<1 | 2>(() =>
    online.isOnline ? (online.turn === online.mySlot ? 1 : 2) : 1
  );
  const [winner, setWinner] = useState<0 | 1 | 2 | "draw">(0);
  const [winReason, setWinReason] = useState<string>("");
  const [winCells, setWinCells] = useState<Set<string>>(new Set());
  const [winLine, setWinLine] = useState<[number, number][] | null>(null);
  const [surrenderStage, setSurrenderStage] = useState<"none" | "early" | "mid" | "late">("none");
  const [hoverCol, setHoverCol] = useState<number>(3);
  const [isDragging, setIsDragging] = useState(false);
  const [dragCenterPct, setDragCenterPct] = useState<number | null>(null);
  const [dropping, setDropping] = useState<DroppingDisc | null>(null);
  const [timeLeft, setTimeLeft] = useState(TURN_SECONDS);
  const [muted, setMuted] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const dragColRef = useRef(3);
  const dropTimerRef = useRef<number | null>(null);
  const lastStreamAtRef = useRef(0);
  const playerDisc = getDiscById(equippedDiscId);
  const oppDisc = isOnline ? getDiscById(online.opponent?.discId) : null;
  const isOver = winner !== 0;

  useEffect(() => {
    return () => {
      if (dropTimerRef.current !== null) {
        window.clearTimeout(dropTimerRef.current);
      }
    };
  }, []);

  const ensureAudio = useCallback(() => {
    if (!audioRef.current && typeof window !== "undefined") {
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AC) audioRef.current = new AC();
      } catch {}
    }
    if (audioRef.current?.state === "suspended") {
      audioRef.current.resume().catch(() => {});
    }
    return audioRef.current;
  }, []);

  const reset = useCallback(() => {
    if (dropTimerRef.current !== null) {
      window.clearTimeout(dropTimerRef.current);
      dropTimerRef.current = null;
    }
    isDraggingRef.current = false;
    dragColRef.current = 3;
    setIsDragging(false);
    setDragCenterPct(null);
    setBoard(emptyBoard());
    setTurn(1);
    setWinner(0);
    setWinReason("");
    setWinCells(new Set());
    setWinLine(null);
    setSurrenderStage("none");
    setHoverCol(3);
    setDropping(null);
    setTimeLeft(TURN_SECONDS);
    setConfirmSurrender(false);
  }, []);

  const finalizeDrop = useCallback(
    (col: number, piece: 1 | 2) => {
      setBoard((prev) => {
        if (prev[0][col] !== 0) return prev;
        const next = prev.map((row) => row.slice());
        dropPiece(next, col, piece);
        const cells = findWin(next, piece);
        if (cells) {
          setWinLine(cells);
          setWinCells(new Set(cells.map(([r, c]) => `${r},${c}`)));
          setWinner(piece);
          setWinReason(
            piece === 1
              ? "وصلت إلى 4 أقراص متتالية!"
              : `وصل ${oppName} إلى 4 متتالية`
          );
          playEndChime(ensureAudio(), muted, piece === 1);
          if (isOnline && piece === 1) {
            online.sendFinish(online.mySlot, "4 أقراص متتالية");
          }
        } else if (!legalCols(next).length) {
          setWinner("draw");
          setWinReason("امتلأت اللوحة بدون فائز");
          playEndChime(ensureAudio(), muted, false);
          if (isOnline && piece === 1) {
            online.sendFinish("draw", "امتلأت اللوحة");
          }
        } else {
          setTurn(piece === 1 ? 2 : 1);
          setTimeLeft(TURN_SECONDS);
        }
        return next;
      });
      setDropping(null);
    },
    [oppName, ensureAudio, muted, isOnline, online]
  );

  const startDrop = useCallback(
    (col: number, piece: 1 | 2, fromRemote = false) => {
      if (winner !== 0 || dropping) return;
      const targetRow = getDropRow(board, col);
      if (targetRow < 0) return;
      if (isOnline && piece === 1 && !fromRemote) {
        online.sendMove(
          "drop",
          { col },
          { nextTurn: online.mySlot === 0 ? 1 : 0 }
        );
      }
      setHoverCol(col);
      dragColRef.current = col;
      setDragCenterPct(null);
      setIsDragging(false);
      isDraggingRef.current = false;
      setDropping({ col, targetRow, piece, started: false });
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setDropping((curr) =>
            curr ? { ...curr, started: true } : null
          );
        });
      });
      const dropMs = 260 + targetRow * 38;
      if (dropTimerRef.current !== null) {
        window.clearTimeout(dropTimerRef.current);
      }
      dropTimerRef.current = window.setTimeout(() => {
        dropTimerRef.current = null;
        playWoodDrop(ensureAudio(), muted);
        finalizeDrop(col, piece);
      }, dropMs);
    },
    [board, dropping, winner, ensureAudio, muted, finalizeDrop, isOnline, online]
  );

  const boardRef = useRef(board);
  boardRef.current = board;
  const finalizeDropRef = useRef(finalizeDrop);
  finalizeDropRef.current = finalizeDrop;
  const startDropRef = useRef(startDrop);
  startDropRef.current = startDrop;

  // Online event subscription: live drag hover, opponent disc drops, rematch sync
  useEffect(() => {
    if (!isOnline) return;
    return online.subscribe((pkt) => {
      if (pkt.type === "rematch_start") {
        reset();
        setTurn(pkt.turn === online.mySlot ? 1 : 2);
        return;
      }
      if (pkt.type === "stream" && pkt.stream.kind === "drag") {
        const d = pkt.stream.payload as { col?: number; centerPct?: number | null } | null;
        if (!d) return;
        if (typeof d.col === "number" && d.col >= 0 && d.col < C) {
          dragColRef.current = d.col;
          setHoverCol(d.col);
        }
        setDragCenterPct(typeof d.centerPct === "number" ? d.centerPct : null);
        return;
      }
      if (pkt.type === "event" && pkt.event.kind === "drop") {
        if (!pkt.isReplay && !online.isSpectator && pkt.event.fromSlot === online.mySlot) return;
        const payload = pkt.event.payload as { col?: number } | null;
        const col = payload?.col;
        if (typeof col !== "number" || col < 0 || col >= C) return;
        const piece: 1 | 2 = pkt.event.fromSlot === online.mySlot ? 1 : 2;
        if (pkt.isReplay) {
          finalizeDropRef.current(col, piece);
        } else {
          startDropRef.current(col, piece, true);
        }
      }
    });
  }, [isOnline, online, reset]);

  // Sync opponent forfeit
  useEffect(() => {
    if (!isOnline || online.status !== "finished" || winner !== 0) return;
    if (online.winReason === "forfeit") {
      const iWon = online.winnerSlot === online.mySlot;
      setWinner(iWon ? 1 : 2);
      setWinReason(iWon ? `استسلم ${oppName}!` : "اخترت الاستسلام");
      playEndChime(ensureAudio(), muted, iWon);
    }
  }, [isOnline, online.status, online.winnerSlot, online.winReason, online.mySlot, winner, oppName, ensureAudio, muted]);

  const getPointerColAndPct = useCallback((clientX: number) => {
    const el = gridRef.current;
    if (!el) return { col: dragColRef.current, centerPct: (dragColRef.current + 0.5) * (100 / C) };
    const rect = el.getBoundingClientRect();
    const rawPct = ((clientX - rect.left) / rect.width) * 100;
    const minCenter = 50 / C;
    const maxCenter = 100 - minCenter;
    const centerPct = Math.max(minCenter, Math.min(maxCenter, rawPct));
    const col = Math.max(0, Math.min(C - 1, Math.floor((rawPct / 100) * C)));
    return { col, centerPct };
  }, []);

  const handleDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isOver || turn !== 1 || dropping || confirmSurrender) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    ensureAudio();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    const { col, centerPct } = getPointerColAndPct(e.clientX);
    isDraggingRef.current = true;
    setIsDragging(true);
    setDragCenterPct(centerPct);
    if (col !== dragColRef.current) {
      dragColRef.current = col;
      setHoverCol(col);
      playWoodTick(audioRef.current, muted);
    } else {
      dragColRef.current = col;
      setHoverCol(col);
    }
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || isOver || turn !== 1 || dropping) return;
    const { col, centerPct } = getPointerColAndPct(e.clientX);
    setDragCenterPct(centerPct);
    if (isOnline) {
      const now = performance.now();
      if (now - lastStreamAtRef.current >= 45) {
        lastStreamAtRef.current = now;
        online.sendStream("drag", { col, centerPct });
      }
    }
    if (col !== dragColRef.current) {
      dragColRef.current = col;
      setHoverCol(col);
      playWoodTick(audioRef.current, muted);
    }
  };

  const cancelDrag = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (e) {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {}
    }
    isDraggingRef.current = false;
    setIsDragging(false);
    setDragCenterPct(null);
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const targetCol = dragColRef.current;
    cancelDrag(e);
    if (isOver || turn !== 1 || dropping || confirmSurrender) return;
    if (board[0][targetCol] === 0) {
      startDrop(targetCol, 1);
    }
  };

  // Bot turn (offline only)
  useEffect(() => {
    if (isOnline || isOver || turn !== 2 || dropping) return;
    const chosen = pickBotCol(board, difficulty);
    if (chosen === null) return;

    const glideTimer = window.setTimeout(() => {
      dragColRef.current = chosen;
      setHoverCol(chosen);
    }, 650);

    const dropTimer = window.setTimeout(() => {
      startDrop(chosen, 2);
    }, 1350);

    return () => {
      window.clearTimeout(glideTimer);
      window.clearTimeout(dropTimer);
    };
  }, [isOnline, board, turn, isOver, dropping, difficulty, startDrop]);

  // Turn timer (auto-drop random valid move at 0s)
  useEffect(() => {
    if (isOver || dropping || confirmSurrender) return;
    if (timeLeft <= 0) {
      if (turn === 1) {
        const valid = legalCols(board);
        if (valid.length) startDrop(valid[Math.floor(Math.random() * valid.length)], 1);
      }
      return;
    }
    const id = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [timeLeft, turn, isOver, dropping, confirmSurrender, board, startDrop]);

  const handleConfirmSurrender = () => {
    const piecesPlaced = board.reduce(
      (sum, row) => sum + row.filter((v) => v !== 0).length,
      0
    );
    const stage: "early" | "mid" | "late" =
      piecesPlaced >= 22 ? "late" : piecesPlaced >= 8 ? "mid" : "early";
    setConfirmSurrender(false);
    setSurrenderStage(stage);
    setWinner(2);
    setWinReason("اخترت الاستسلام");
    playEndChime(ensureAudio(), muted, false);
    if (isOnline) {
      online.forfeit();
    }
  };

  return (
    <div
      className="relative flex h-dvh w-full flex-col items-center justify-center overflow-hidden px-3 select-none"
      dir="ltr"
      style={{
        background: isOver
          ? "radial-gradient(circle at 50% 25%, #3a2315 0%, #24150c 58%, #160c06 100%)"
          : "linear-gradient(125deg, rgba(255,249,238,0.45) 0%, rgba(255,245,228,0) 32%, rgba(190,170,145,0.22) 32.5%, rgba(190,170,145,0.16) 54%, rgba(255,248,236,0.35) 54.5%, rgba(255,248,236,0) 78%), linear-gradient(180deg, #e7dfd4 0%, #ddd2c4 62%, #d5c7b5 100%)",
      }}
    >
      {/* Subtle sunlit marble tabletop band at bottom */}
      {!isOver && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[31%]"
          style={{
            background:
              "linear-gradient(180deg, rgba(168,150,128,0.34) 0%, rgba(235,228,218,0.85) 8%, #efe9df 45%, #ded5c8 100%)",
            borderTop: "1px solid rgba(255,255,255,0.65)",
          }}
        />
      )}

      {/* Top-right Opponent Info (with online custom background visible to everyone) */}
      <header
        className={`absolute left-1/2 top-4 z-20 flex w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2 items-center justify-end gap-2.5 transition-all duration-500 ${
          isOver ? "pointer-events-none -translate-y-4 opacity-0" : "opacity-100"
        }`}
      >
        {(() => {
          const oppBanner = isOnline ? online.opponent?.bannerUrl || null : null;
          return (
            <div
              className={`relative flex min-w-0 items-center gap-2 overflow-hidden rounded-2xl transition-all ${
                oppBanner ? "border border-[#d7ab71]/50 px-2.5 py-1 shadow-md" : ""
              }`}
            >
              <PlayerBannerBg src={oppBanner} className="opacity-100" overlayClassName="bg-[#1a0f08]/55" />
              {turn === 2 && !isOver && (
                <span
                  className={`relative z-10 text-[18px] font-black tabular-nums ${
                    oppBanner ? "text-[#ffe3a3] drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)]" : "text-[#2a1d12]"
                  }`}
                >
                  {timeLeft}
                </span>
              )}
              <span
                className={`relative z-10 max-w-[140px] truncate text-[14px] font-extrabold ${
                  oppBanner ? "text-[#fff4e3] drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)]" : "text-[#2a1d12]"
                }`}
              >
                {oppName}
              </span>
              <span className="relative z-10 h-3 w-3 shrink-0 rounded-full bg-[#24509a] shadow-inner ring-1 ring-black/20" />
              <PlayerAvatar
                name={oppName}
                photoUrl={oppAvatar}
                frameId={oppFrameId}
                isBot={!isOnline}
                size="sm"
                className="relative z-10 ring-2 ring-white/80 shadow-md"
              />
            </div>
          );
        })()}
      </header>

      {/* Main Wooden Rack + Draggable Floating Disc */}
      <div
        className={`relative z-10 w-full max-w-[404px] origin-center touch-none transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          !isOver && turn === 1 && !dropping ? (isDragging ? "cursor-grabbing" : "cursor-grab") : ""
        }`}
        style={{
          transform: isOver ? "translateY(-22vh) scale(0.58)" : "translateY(2vh) scale(1)",
        }}
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onPointerCancel={cancelDrag}
      >
        {/* Floating Disc Rail above the rack (horizontal padding mirrors the rack's inner grid alignment) */}
        <div
          className={`relative mb-2 h-[14vw] max-h-[54px] w-full px-[13.5px] sm:px-[15.5px] transition-opacity duration-200 ${
            isOver ? "opacity-0" : "opacity-100"
          }`}
        >
          <div className="relative h-full w-full">
            {!dropping && !isOver && (
              <div
                className="pointer-events-none absolute top-0 flex h-full w-[14.2857%] -translate-x-1/2 items-center justify-center p-1"
                style={{
                  left:
                    dragCenterPct !== null
                      ? `${dragCenterPct}%`
                      : `${(hoverCol + 0.5) * (100 / C)}%`,
                  transition: isDragging ? "none" : "left 180ms ease-out",
                  transform: isDragging ? "translateY(-3px) scale(1.06)" : "translateY(0) scale(1)",
                }}
              >
                <WoodenDisc
                  side={turn}
                  equippedImg={turn === 1 ? playerDisc?.image : oppDisc?.image}
                  equippedName={turn === 1 ? playerDisc?.name : oppDisc?.name}
                />
              </div>
            )}
          </div>
        </div>

        {/* Natural Carved Oak Connect 4 Rack with 4 corner brass screws */}
        <div
          className="relative rounded-[14px] p-3 sm:p-3.5"
          style={{
            background:
              "repeating-linear-gradient(90deg, rgba(120,76,34,0.08) 0px, rgba(120,76,34,0.08) 2px, transparent 2px, transparent 8px), linear-gradient(115deg, #d7bc92 0%, #c8a371 38%, #dfb982 54%, #bc9460 100%)",
            border: "1.5px solid #967042",
            boxShadow:
              "0 22px 44px rgba(48,30,14,0.34), inset 0 2px 1px rgba(255,244,220,0.65), inset 0 -3px 6px rgba(104,68,30,0.45)",
          }}
        >
          {/* Corner brass screws */}
          {[
            "left-1.5 top-1.5",
            "right-1.5 top-1.5",
            "left-1.5 bottom-1.5",
            "right-1.5 bottom-1.5",
          ].map((pos) => (
            <span
              key={pos}
              className={`pointer-events-none absolute ${pos} flex h-2.5 w-2.5 items-center justify-center rounded-full border border-[#6e4c26]`}
              style={{
                background: "radial-gradient(circle at 35% 30%, #f1d8ad 0%, #a57a47 100%)",
              }}
            >
              <span className="h-[1px] w-1.5 -rotate-45 bg-[#5c3d1e]/80" />
            </span>
          ))}

          {/* 6 x 7 Recessed Round Slots */}
          <div
            ref={gridRef}
            className="pointer-events-none relative grid grid-cols-7 gap-1.5 sm:gap-2"
          >
            {/* Subtle column guide while dragging */}
            {isDragging && !isOver && turn === 1 && !dropping && (
              <div
                className="pointer-events-none absolute -inset-y-1 z-10 rounded-xl bg-white/15 ring-1 ring-white/25 transition-[left] duration-75"
                style={{
                  width: `${100 / C}%`,
                  left: `${hoverCol * (100 / C)}%`,
                }}
              />
            )}

            {dropping && (
              <div
                className="pointer-events-none absolute z-20 p-[2px]"
                style={{
                  width: `${100 / C}%`,
                  height: `${100 / R}%`,
                  left: `${dropping.col * (100 / C)}%`,
                  top: dropping.started ? `${dropping.targetRow * (100 / R)}%` : "-22%",
                  transition: dropping.started
                    ? `top ${260 + dropping.targetRow * 38}ms cubic-bezier(0.55, 0.05, 0.85, 0.35)`
                    : "none",
                }}
              >
                <WoodenDisc
                  side={dropping.piece}
                  equippedImg={dropping.piece === 1 ? playerDisc?.image : oppDisc?.image}
                  equippedName={dropping.piece === 1 ? playerDisc?.name : oppDisc?.name}
                />
              </div>
            )}
            {Array.from({ length: R }).map((_, r) =>
              Array.from({ length: C }).map((_, c) => {
                const val = board[r][c];
                const key = `${r},${c}`;
                const isWin = winCells.has(key);
                const dimNonWin = winCells.size > 0 && val !== 0 && !isWin;
                return (
                  <div
                    key={key}
                    className="relative aspect-square w-full overflow-hidden rounded-full"
                    style={{
                      background:
                        val === 0
                          ? "radial-gradient(circle at 55% 65%, #e3d7c6 0%, #cfc1ae 68%, #9f825d 100%)"
                          : "transparent",
                      boxShadow: isWin
                        ? "0 0 0 3px #ffe285, 0 0 18px rgba(255,214,92,0.85)"
                        : "inset 0 3px 6px rgba(68,42,16,0.58), inset 0 -1px 2px rgba(255,244,220,0.45), 0 0 0 1.5px rgba(136,94,48,0.45)",
                      opacity: dimNonWin ? 0.62 : 1,
                      transition: "opacity 350ms ease, box-shadow 350ms ease",
                    }}
                  >
                    {val !== 0 && (
                      <div
                        className={`h-full w-full p-[2px] transition-transform duration-300 ${
                          isWin ? "scale-[1.06] rounded-full" : ""
                        }`}
                      >
                        <WoodenDisc
                          side={val as 1 | 2}
                          equippedImg={val === 1 ? playerDisc?.image : oppDisc?.image}
                          equippedName={val === 1 ? playerDisc?.name : oppDisc?.name}
                        />
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {/* Continuous hollow golden rounded capsule frame enclosing the 4 winning discs */}
            {winLine && winLine.length === 4 && (() => {
              const [r1, c1] = winLine[0];
              const [r2, c2] = winLine[3];
              const x1 = (c1 + 0.5) * (700 / C);
              const y1 = (r1 + 0.5) * (600 / R);
              const x2 = (c2 + 0.5) * (700 / C);
              const y2 = (r2 + 0.5) * (600 / R);
              const cx = (x1 + x2) / 2;
              const cy = (y1 + y2) / 2;
              const dist = Math.hypot(x2 - x1, y2 - y1);
              const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
              const rectH = 104;
              const rectW = dist + rectH;
              return (
                <svg
                  viewBox="0 0 700 600"
                  className="pointer-events-none absolute inset-0 z-30 h-full w-full overflow-visible"
                >
                  <g transform={`translate(${cx} ${cy}) rotate(${angle})`}>
                    {/* Outer warm glow */}
                    <rect
                      x={-rectW / 2}
                      y={-rectH / 2}
                      width={rectW}
                      height={rectH}
                      rx={rectH / 2}
                      fill="none"
                      stroke="#ffbe3b"
                      strokeOpacity="0.45"
                      strokeWidth="18"
                    />
                    {/* Crisp hollow golden frame */}
                    <rect
                      x={-rectW / 2}
                      y={-rectH / 2}
                      width={rectW}
                      height={rectH}
                      rx={rectH / 2}
                      fill="none"
                      stroke="#ffe999"
                      strokeWidth="8"
                    />
                  </g>
                </svg>
              );
            })()}
          </div>
        </div>

        {/* Carved wooden base stand with active-turn color strip */}
        <div className="relative mx-auto -mt-0.5 flex flex-col items-center">
          <div
            className="h-3.5 w-[104%] -mx-[2%] rounded-b-[10px] border border-t-0 border-[#8f6a3c] px-4 flex items-center"
            style={{
              background: "linear-gradient(180deg, #b8915d 0%, #9c7442 100%)",
              boxShadow: "0 10px 22px rgba(48,30,14,0.32), inset 0 1px 0 rgba(255,238,200,0.4)",
            }}
          >
            {/* Active turn indicator bar matching the video */}
            <div className="h-[3.5px] w-full overflow-hidden rounded-full bg-black/20">
              <div
                className="h-full w-full transition-colors duration-300"
                style={{
                  backgroundColor: isOver
                    ? "transparent"
                    : turn === 1
                      ? "#d94333"
                      : "#2f64bf",
                }}
              />
            </div>
          </div>
          <div className="flex w-[92%] justify-between">
            <div className="h-2.5 w-8 rounded-b-md bg-[#876238] shadow-md" />
            <div className="h-2.5 w-8 rounded-b-md bg-[#876238] shadow-md" />
          </div>
        </div>
      </div>

      {/* Bottom Bar matching video: Left sound + surrender icons | Right timer + dot + name + avatar */}
      <footer
        className={`absolute left-1/2 bottom-5 z-20 flex w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2 items-center justify-between gap-2 transition-all duration-500 ${
          isOver ? "pointer-events-none translate-y-4 opacity-0" : "opacity-100"
        }`}
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? "تشغيل الصوت" : "كتم الصوت"}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#4a311e] text-[#f5e7d2] shadow-md transition hover:bg-[#5c3e26] active:scale-95"
          >
            {muted ? <VolumeX className="h-4.5 w-4.5" /> : <Volume2 className="h-4.5 w-4.5" />}
          </button>

          <button
            type="button"
            onClick={() => setConfirmSurrender(true)}
            aria-label="استسلام"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#4a311e] text-[#f5e7d2] shadow-md transition hover:bg-[#5c3e26] active:scale-95"
          >
            <Flag className="h-4.5 w-4.5" />
          </button>
        </div>

        {(() => {
          const myBanner = online.isSpectator
            ? online.me?.bannerUrl || null
            : (isOnline ? online.me?.bannerUrl : null) || customBanner;
          return (
            <div
              className={`relative flex min-w-0 items-center gap-2 overflow-hidden rounded-2xl transition-all ${
                myBanner
                  ? "border border-[#d7ab71]/50 px-2.5 py-1 shadow-md"
                  : ""
              }`}
            >
              <PlayerBannerBg src={myBanner} className="opacity-100" overlayClassName="bg-[#1a0f08]/55" />
              {turn === 1 && !isOver && (
                <span
                  className={`relative z-10 text-[18px] font-black tabular-nums ${
                    myBanner ? "text-[#ffe3a3] drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)]" : "text-[#2a1d12]"
                  }`}
                >
                  {timeLeft}
                </span>
              )}
              <span className="relative z-10 h-3 w-3 shrink-0 rounded-full bg-[#c03227] shadow-inner ring-1 ring-black/20" />
              <span
                className={`relative z-10 max-w-[120px] truncate text-[14px] font-extrabold ${
                  myBanner ? "text-[#fff4e3] drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)]" : "text-[#2a1d12]"
                }`}
              >
                {playerName || "انت"}
              </span>
              <PlayerAvatar
                name={playerName}
                photoUrl={playerAvatar}
                frameId={playerFrameId}
                size="sm"
                className="relative z-10 ring-2 ring-white/80 shadow-md"
              />
            </div>
          );
        })()}
      </footer>

      <SurrenderConfirmModal
        open={confirmSurrender}
        onCancel={() => setConfirmSurrender(false)}
        onConfirm={handleConfirmSurrender}
      />

      {isOver && (
        <GameEndScreen
          hasLiveShrunkBoard
          outcome={winner === "draw" ? "draw" : winner === 1 ? "win" : "loss"}
          reason={winReason}
          surrenderStage={surrenderStage}
          playerName={playerName || "انت"}
          playerAvatar={playerAvatar}
          playerFrameId={playerFrameId}
          botName={oppName}
          botAvatar={oppAvatar}
          botFrameId={oppFrameId}
          onRematch={reset}
          onExit={onExit}
        />
      )}
    </div>
  );
}

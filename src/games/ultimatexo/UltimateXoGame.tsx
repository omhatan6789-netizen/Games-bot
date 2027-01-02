import { useCallback, useEffect, useRef, useState } from "react";
import { Flag, Volume2, VolumeX } from "lucide-react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useGameReward } from "../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../miniapp/PlayerAvatar";
import { PlayerBannerBg } from "../../miniapp/PlayerBannerBg";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";

type Difficulty = "سهل" | "متوسط" | "صعب";
type Mark = 0 | 1 | 2; // 1 = local player (X), 2 = opponent (O)
type BoardOwner = 0 | 1 | 2 | 3; // 3 = drawn mini-board

const TURN_SECONDS = 25;

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkLineWinner(cells: number[]): 0 | 1 | 2 {
  for (const [a, b, c] of LINES) {
    if (cells[a] !== 0 && cells[a] !== 3 && cells[a] === cells[b] && cells[a] === cells[c]) {
      return cells[a] as 1 | 2;
    }
  }
  return 0;
}

function getWinningLine(cells: number[]): number[] | null {
  for (const line of LINES) {
    const [a, b, c] = line;
    if (cells[a] !== 0 && cells[a] !== 3 && cells[a] === cells[b] && cells[a] === cells[c]) {
      return line;
    }
  }
  return null;
}

function createEmptyBoards(): Mark[][] {
  return Array.from({ length: 9 }, () => Array<Mark>(9).fill(0));
}

function computeMiniOwner(cells: Mark[]): BoardOwner {
  const w = checkLineWinner(cells);
  if (w) return w;
  return cells.every((c) => c !== 0) ? 3 : 0;
}

function getLegalMoves(boards: Mark[][], owners: BoardOwner[], activeBoard: number | null): Array<[number, number]> {
  const targets =
    activeBoard !== null && owners[activeBoard] === 0
      ? [activeBoard]
      : owners.map((o, i) => (o === 0 ? i : -1)).filter((i) => i >= 0);

  const moves: Array<[number, number]> = [];
  for (const b of targets) {
    for (let c = 0; c < 9; c++) {
      if (boards[b][c] === 0) moves.push([b, c]);
    }
  }
  return moves;
}

function evaluateMetaState(owners: BoardOwner[], boards: Mark[][], side: 1 | 2): number {
  const opp: 1 | 2 = side === 1 ? 2 : 1;
  const metaWin = checkLineWinner(owners);
  if (metaWin === side) return 10000;
  if (metaWin === opp) return -10000;

  let score = 0;
  // Mini-board control weights
  const posWeights = [3, 2, 3, 2, 5, 2, 3, 2, 3];
  for (let i = 0; i < 9; i++) {
    if (owners[i] === side) score += 100 + posWeights[i] * 8;
    else if (owners[i] === opp) score -= 100 + posWeights[i] * 8;
    else if (owners[i] === 0) {
      // Partial mini-board threats
      for (const [a, b, c] of LINES) {
        const vals = [boards[i][a], boards[i][b], boards[i][c]];
        const mine = vals.filter((v) => v === side).length;
        const theirs = vals.filter((v) => v === opp).length;
        if (mine === 2 && theirs === 0) score += 14;
        else if (theirs === 2 && mine === 0) score -= 16;
      }
    }
  }

  // Meta two-in-a-row threats
  for (const [a, b, c] of LINES) {
    const vals = [owners[a], owners[b], owners[c]];
    const mine = vals.filter((v) => v === side).length;
    const theirs = vals.filter((v) => v === opp).length;
    const draws = vals.filter((v) => v === 3).length;
    if (draws > 0) continue;
    if (mine === 2 && theirs === 0) score += 180;
    else if (theirs === 2 && mine === 0) score -= 210;
  }

  return score;
}

function pickBotMove(
  boards: Mark[][],
  owners: BoardOwner[],
  activeBoard: number | null,
  difficulty: Difficulty
): [number, number] | null {
  const moves = getLegalMoves(boards, owners, activeBoard);
  if (!moves.length) return null;

  if (difficulty === "سهل") {
    // Still grabs an obvious mini-board win sometimes so it feels alive
    const winNow = moves.find(([b, c]) => {
      const copy = boards[b].slice();
      copy[c] = 2;
      return checkLineWinner(copy) === 2;
    });
    if (winNow && Math.random() < 0.55) return winNow;
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const scored = moves.map(([b, c]) => {
    const nextBoards = boards.map((row, idx) => (idx === b ? row.slice() : row));
    nextBoards[b][c] = 2;
    const nextOwners = owners.slice();
    const prevOwner = owners[b];
    nextOwners[b] = computeMiniOwner(nextBoards[b]);

    let s = evaluateMetaState(nextOwners, nextBoards, 2);

    // Bonus for winning a mini-board
    if (prevOwner === 0 && nextOwners[b] === 2) s += 160;
    // Bonus for blocking player's mini-board win
    const checkBlock = boards[b].slice();
    checkBlock[c] = 1;
    if (prevOwner === 0 && checkLineWinner(checkBlock) === 1) s += 110;

    // Slight preference for strategic cells
    if (c === 4) s += 20;
    else if (c === 0 || c === 2 || c === 6 || c === 8) s += 10;

    // Penalty for handing free choice to the opponent
    if (nextOwners[c] !== 0) {
      s -= difficulty === "صعب" ? 130 : 65;
    } else if (difficulty === "صعب") {
      // Penalize sending opponent into a board where they can immediately win it
      let oppCanWinMini = false;
      for (let oc = 0; oc < 9; oc++) {
        if (nextBoards[c][oc] !== 0) continue;
        const sim = nextBoards[c].slice();
        sim[oc] = 1;
        if (checkLineWinner(sim) === 1) {
          oppCanWinMini = true;
          // Worse if that mini win wins the whole game!
          const simOwners = nextOwners.slice();
          simOwners[c] = 1;
          if (checkLineWinner(simOwners) === 1) s -= 9000;
          break;
        }
      }
      if (oppCanWinMini) s -= 170;
    }

    // Immediate game win beats everything
    if (checkLineWinner(nextOwners) === 2) s += 50000;

    // Small noise so games stay fresh
    s += (Math.random() - 0.5) * (difficulty === "صعب" ? 14 : 45);

    return { move: [b, c] as [number, number], score: s };
  });

  scored.sort((a, b) => b.score - a.score);
  if (difficulty === "متوسط" && scored.length > 1 && Math.random() < 0.28) {
    return scored[1].move;
  }
  return scored[0].move;
}

function playTapSound(ctx: AudioContext | null, muted: boolean, isPlayer: boolean) {
  if (!ctx || muted) return;
  try {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(isPlayer ? 520 : 360, t);
    osc.frequency.exponentialRampToValueAtTime(isPlayer ? 680 : 280, t + 0.06);
    gain.gain.setValueAtTime(0.065, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  } catch {}
}

function playBoardClaimSound(ctx: AudioContext | null, muted: boolean, isPlayer: boolean) {
  if (!ctx || muted) return;
  try {
    const notes = isPlayer ? [440, 659.25] : [330, 246.94];
    notes.forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  } catch {}
}

function playEndChime(ctx: AudioContext | null, muted: boolean, won: boolean) {
  if (!ctx || muted) return;
  try {
    const notes = won ? [392, 523.25, 659.25, 783.99] : [330, 277.18, 220];
    notes.forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.1;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  } catch {}
}

interface UltimateXoGameProps {
  difficulty: Difficulty;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName?: string;
  botAvatar?: string | null;
  onExit: () => void;
}

export function UltimateXoGame({
  difficulty,
  playerName,
  playerAvatar,
  playerFrameId,
  botName = "𝒍𝒐𝒌𝒊",
  botAvatar,
  onExit,
}: UltimateXoGameProps) {
  const { customBanner } = useGameReward();
  const online = useOnlineMatch();
  const isOnline = online.isOnline;
  const oppName = isOnline ? online.opponent?.name || botName : botName;
  const oppAvatar = isOnline ? online.opponent?.photoUrl || botAvatar : botAvatar;
  const oppFrameId = isOnline ? online.opponent?.frameId || null : null;
  const selfName = online.isSpectator
    ? online.players[0]?.name || "اللاعب 1"
    : playerName || "انت";
  const selfAvatar = online.isSpectator
    ? online.players[0]?.photoUrl || null
    : playerAvatar;
  const selfFrameId = online.isSpectator
    ? online.players[0]?.frameId || null
    : playerFrameId;

  // Slot 0 (creator) is ALWAYS X (rose) and goes first; slot 1 is ALWAYS O (sky)
  const mySymbol: "X" | "O" = isOnline ? (online.mySlot === 0 ? "X" : "O") : "X";
  const oppSymbol: "X" | "O" = mySymbol === "X" ? "O" : "X";
  const myIsX = mySymbol === "X";
  const myGlyph = myIsX ? "✕" : "○";
  const oppGlyph = myIsX ? "○" : "✕";

  const [boards, setBoards] = useState<Mark[][]>(createEmptyBoards);
  const [owners, setOwners] = useState<BoardOwner[]>(() => Array<BoardOwner>(9).fill(0));
  const [activeBoard, setActiveBoard] = useState<number | null>(null);
  const [lastMove, setLastMove] = useState<[number, number] | null>(null);
  const [turn, setTurn] = useState<1 | 2>(() =>
    online.isOnline ? (online.turn === online.mySlot ? 1 : 2) : 1
  );
  const [winner, setWinner] = useState<0 | 1 | 2 | "draw">(0);
  const [winReason, setWinReason] = useState("");
  const [metaWinLine, setMetaWinLine] = useState<number[] | null>(null);
  const [surrenderStage, setSurrenderStage] = useState<"none" | "early" | "mid" | "late">("none");
  const [timeLeft, setTimeLeft] = useState(TURN_SECONDS);
  const [muted, setMuted] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);

  const audioRef = useRef<AudioContext | null>(null);
  const boardsRef = useRef(boards);
  const ownersRef = useRef(owners);
  const activeBoardRef = useRef(activeBoard);
  const winnerRef = useRef(winner);
  boardsRef.current = boards;
  ownersRef.current = owners;
  activeBoardRef.current = activeBoard;
  winnerRef.current = winner;

  const isOver = winner !== 0;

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

  const reset = useCallback(() => {
    setBoards(createEmptyBoards());
    setOwners(Array<BoardOwner>(9).fill(0));
    setActiveBoard(null);
    setLastMove(null);
    setTurn(1);
    setWinner(0);
    setWinReason("");
    setMetaWinLine(null);
    setSurrenderStage("none");
    setTimeLeft(TURN_SECONDS);
    setConfirmSurrender(false);
  }, []);

  const applyMove = useCallback(
    (b: number, c: number, piece: 1 | 2, opts?: { fromRemote?: boolean; isReplay?: boolean }) => {
      if (winnerRef.current !== 0) return;
      const curBoards = boardsRef.current;
      const curOwners = ownersRef.current;
      const curActive = activeBoardRef.current;
      if (b < 0 || b > 8 || c < 0 || c > 8) return;
      if (!opts?.isReplay) {
        if (curOwners[b] !== 0 || curBoards[b][c] !== 0) return;
        if (curActive !== null && curOwners[curActive] === 0 && b !== curActive) return;
      } else if (curBoards[b][c] !== 0) {
        return;
      }

      if (isOnline && piece === 1 && !opts?.fromRemote && !opts?.isReplay) {
        online.sendMove(
          "play",
          { b, c },
          { nextTurn: online.mySlot === 0 ? 1 : 0 }
        );
      }

      const nextBoards = curBoards.map((row, idx) => (idx === b ? row.slice() : row));
      nextBoards[b][c] = piece;
      const prevOwner = curOwners[b];
      const nextOwners = curOwners.slice();
      const newMiniOwner = computeMiniOwner(nextBoards[b]);
      nextOwners[b] = newMiniOwner;

      const claimedMini = prevOwner === 0 && (newMiniOwner === 1 || newMiniOwner === 2);

      // Update refs immediately for replay sequences
      boardsRef.current = nextBoards;
      ownersRef.current = nextOwners;

      setBoards(nextBoards);
      setOwners(nextOwners);
      setLastMove([b, c]);

      const metaLine = getWinningLine(nextOwners);
      if (metaLine) {
        const w = nextOwners[metaLine[0]] as 1 | 2;
        setMetaWinLine(metaLine);
        setActiveBoard(null);
        activeBoardRef.current = null;
        setWinner(w);
        winnerRef.current = w;
        setWinReason(w === 1 ? "أكملت 3 مربعات كبيرة متتالية!" : `أكمل ${oppName} 3 مربعات متتالية`);
        if (!opts?.isReplay) playEndChime(ensureAudio(), muted, w === 1);
        if (isOnline && w === 1 && !opts?.isReplay) {
          online.sendFinish(online.mySlot, "3 مربعات كبيرة متتالية");
        }
        return;
      }

      const allClosed = nextOwners.every((o) => o !== 0);
      if (allClosed) {
        const xCount = nextOwners.filter((o) => o === 1).length;
        const oCount = nextOwners.filter((o) => o === 2).length;
        const result: 1 | 2 | "draw" = xCount > oCount ? 1 : oCount > xCount ? 2 : "draw";
        setActiveBoard(null);
        activeBoardRef.current = null;
        setWinner(result);
        winnerRef.current = result;
        setWinReason(
          result === "draw"
            ? `تعادل بعدد المربعات (${xCount} - ${oCount})`
            : result === 1
              ? `فزت بأغلبية المربعات (${xCount} - ${oCount})`
              : `فاز ${oppName} بأغلبية المربعات (${oCount} - ${xCount})`
        );
        if (!opts?.isReplay) playEndChime(ensureAudio(), muted, result === 1);
        if (isOnline && !opts?.isReplay) {
          if (result === "draw") online.sendFinish("draw", "تعادل");
          else if (result === 1) online.sendFinish(online.mySlot, "أغلبية المربعات");
        }
        return;
      }

      const nextActive = nextOwners[c] === 0 ? c : null;
      activeBoardRef.current = nextActive;
      setActiveBoard(nextActive);
      setTurn(piece === 1 ? 2 : 1);
      setTimeLeft(TURN_SECONDS);

      if (!opts?.isReplay) {
        if (claimedMini) playBoardClaimSound(ensureAudio(), muted, piece === 1);
        else playTapSound(ensureAudio(), muted, piece === 1);
      }
    },
    [isOnline, online, oppName, ensureAudio, muted]
  );

  const applyMoveRef = useRef(applyMove);
  applyMoveRef.current = applyMove;

  // Online sync
  useEffect(() => {
    if (!isOnline) return;
    return online.subscribe((pkt) => {
      if (pkt.type === "rematch_start") {
        reset();
        setTurn(pkt.turn === online.mySlot ? 1 : 2);
        return;
      }
      if (pkt.type === "event" && pkt.event.kind === "play") {
        if (!pkt.isReplay && !online.isSpectator && pkt.event.fromSlot === online.mySlot) return;
        const p = pkt.event.payload as { b?: number; c?: number } | null;
        if (typeof p?.b !== "number" || typeof p?.c !== "number") return;
        const piece: 1 | 2 = pkt.event.fromSlot === online.mySlot ? 1 : 2;
        applyMoveRef.current(p.b, p.c, piece, {
          fromRemote: true,
          isReplay: pkt.isReplay,
        });
      }
    });
  }, [isOnline, online, reset]);

  // Keep initial turn synced with server slot once match:state arrives before first move
  useEffect(() => {
    if (!isOnline || winner !== 0) return;
    const anyMove = boardsRef.current.some((row) => row.some((v) => v !== 0));
    if (!anyMove) {
      setTurn(online.turn === online.mySlot ? 1 : 2);
    }
  }, [isOnline, online.mySlot, online.turn, online.status, winner]);

  // Forfeit sync
  useEffect(() => {
    if (!isOnline || online.status !== "finished" || winner !== 0) return;
    if (online.winReason === "forfeit") {
      const iWon = online.winnerSlot === online.mySlot;
      setWinner(iWon ? 1 : 2);
      setWinReason(iWon ? `استسلم ${oppName}!` : "اخترت الاستسلام");
      playEndChime(ensureAudio(), muted, iWon);
    }
  }, [isOnline, online.status, online.winnerSlot, online.winReason, online.mySlot, winner, oppName, ensureAudio, muted]);

  // Bot turn (offline only)
  useEffect(() => {
    if (isOnline || isOver || turn !== 2 || confirmSurrender) return;
    const t = window.setTimeout(() => {
      const choice = pickBotMove(boardsRef.current, ownersRef.current, activeBoardRef.current, difficulty);
      if (choice) applyMoveRef.current(choice[0], choice[1], 2);
    }, 620);
    return () => window.clearTimeout(t);
  }, [isOnline, isOver, turn, confirmSurrender, difficulty]);

  // Turn timer
  useEffect(() => {
    if (online.isSpectator || isOver || confirmSurrender) return;
    if (timeLeft <= 0) {
      if (turn === 1) {
        const moves = getLegalMoves(boardsRef.current, ownersRef.current, activeBoardRef.current);
        if (moves.length) {
          const pick = moves[Math.floor(Math.random() * moves.length)];
          applyMoveRef.current(pick[0], pick[1], 1);
        }
      }
      return;
    }
    const id = window.setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [online.isSpectator, timeLeft, turn, isOver, confirmSurrender]);

  const handleConfirmSurrender = () => {
    const totalMoves = boards.reduce((sum, mini) => sum + mini.filter((v) => v !== 0).length, 0);
    const stage: "early" | "mid" | "late" =
      totalMoves >= 24 ? "late" : totalMoves >= 9 ? "mid" : "early";
    setConfirmSurrender(false);
    setSurrenderStage(stage);
    setWinner(2);
    setWinReason("اخترت الاستسلام");
    playEndChime(ensureAudio(), muted, false);
    if (isOnline) online.forfeit();
  };

  const myWonCount = owners.filter((o) => o === 1).length;
  const oppWonCount = owners.filter((o) => o === 2).length;
  const xWonCount = myIsX ? myWonCount : oppWonCount;
  const oWonCount = myIsX ? oppWonCount : myWonCount;
  const oppBanner = isOnline ? online.opponent?.bannerUrl || null : null;
  const myBanner = online.isSpectator
    ? online.players[0]?.bannerUrl || null
    : (isOnline ? online.me?.bannerUrl : null) || customBanner;

  const isBoardActive = (b: number) => {
    if (isOver || owners[b] !== 0) return false;
    return activeBoard === null || owners[activeBoard] !== 0 || activeBoard === b;
  };

  const turnHint =
    isOver
      ? ""
      : online.isSpectator
        ? turn === 1
          ? `دور ${selfName} (${mySymbol})`
          : `دور ${oppName} (${oppSymbol})`
        : turn === 1
          ? activeBoard === null
            ? `دورك (${mySymbol}) — اختر أي مربع مفتوح`
            : `دورك (${mySymbol}) — العب داخل المربع المضيء`
          : `دور ${oppName} (${oppSymbol})`;

  return (
    <div
      className="relative flex h-dvh w-full flex-col items-center justify-between overflow-hidden px-3 py-3 select-none"
      dir="ltr"
      style={{
        background:
          "radial-gradient(circle at 50% 18%, #202d4c 0%, #111829 58%, #0a0f1c 100%)",
      }}
    >
      {/* Top Opponent HUD */}
      <header
        className={`relative z-20 flex w-full max-w-[430px] items-center justify-between gap-2 transition-all duration-500 ${
          isOver ? "pointer-events-none -translate-y-4 opacity-0" : "opacity-100"
        }`}
      >
        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-300 tabular-nums" dir="rtl">
          <span className="text-rose-400">X {xWonCount}</span>
          <span className="text-slate-600">·</span>
          <span className="text-sky-400">O {oWonCount}</span>
        </div>

        <div
          className={`relative flex min-w-0 items-center gap-2 overflow-hidden rounded-2xl transition-all ${
            oppBanner
              ? myIsX
                ? "border border-sky-300/40 px-2.5 py-1 shadow-md"
                : "border border-rose-300/40 px-2.5 py-1 shadow-md"
              : turn === 2
                ? myIsX
                  ? "bg-sky-500/15 px-2.5 py-1 ring-1 ring-sky-400/50"
                  : "bg-rose-500/15 px-2.5 py-1 ring-1 ring-rose-400/50"
                : "px-1 py-0.5"
          }`}
        >
          <PlayerBannerBg src={oppBanner} className="opacity-100" overlayClassName="bg-[#0b1220]/60" />
          {turn === 2 && !isOver && (
            <span className={`relative z-10 text-base font-black tabular-nums ${myIsX ? "text-sky-300" : "text-rose-300"}`}>
              {timeLeft}
            </span>
          )}
          <span className="relative z-10 max-w-[130px] truncate text-sm font-extrabold text-white">
            {oppName}
          </span>
          <span
            className={`relative z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-black ring-1 ${
              myIsX
                ? "bg-sky-500/20 text-sky-300 ring-sky-400/50"
                : "bg-rose-500/20 text-rose-300 ring-rose-400/50"
            }`}
          >
            {oppSymbol}
          </span>
          <PlayerAvatar
            name={oppName}
            photoUrl={oppAvatar}
            frameId={oppFrameId}
            isBot={!isOnline}
            size="sm"
            className="relative z-10 ring-2 ring-white/25"
          />
        </div>
      </header>

      {/* Main 3x3 Meta Board */}
      <div
        className="relative z-10 flex w-full max-w-[410px] flex-col items-center gap-2.5 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          transform: isOver ? "translateY(-19vh) scale(0.62)" : "translateY(0) scale(1)",
        }}
      >
        {!isOver && (
          <p
            dir="rtl"
            className={`text-center text-xs font-extrabold tracking-wide ${
              turn === 1 ? "text-amber-300" : "text-sky-300"
            }`}
          >
            {turnHint}
          </p>
        )}

        <div className="grid w-full aspect-square grid-cols-3 gap-2 rounded-2xl border border-slate-700/80 bg-slate-950/90 p-2 shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
          {boards.map((mini, b) => {
            const owner = owners[b];
            const active = isBoardActive(b) && turn === 1;
            const oppActive = isBoardActive(b) && turn === 2;
            const isMetaWinCell = Boolean(metaWinLine?.includes(b));
            return (
              <div
                key={b}
                className={`relative grid aspect-square grid-cols-3 gap-[3px] rounded-xl p-[4px] transition-all duration-200 ${
                  isMetaWinCell
                    ? "bg-amber-400/20 ring-2 ring-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.45)]"
                    : active
                      ? "bg-amber-400/12 ring-2 ring-amber-300/90 shadow-[0_0_16px_rgba(251,191,36,0.28)]"
                      : oppActive
                        ? "bg-sky-400/10 ring-1 ring-sky-400/55"
                        : "bg-slate-900/90 ring-1 ring-slate-800"
                }`}
              >
                {mini.map((cell, c) => {
                  const isLast = lastMove?.[0] === b && lastMove?.[1] === c;
                  const clickable =
                    !online.isSpectator && !isOver && turn === 1 && active && cell === 0 && owner === 0;
                  return (
                    <button
                      key={c}
                      type="button"
                      disabled={!clickable}
                      onClick={() => {
                        ensureAudio();
                        applyMove(b, c, 1);
                      }}
                      className={`relative flex aspect-square items-center justify-center rounded-[5px] bg-slate-800/85 text-lg font-black leading-none transition-transform duration-100 ${
                        clickable
                          ? "cursor-pointer hover:bg-slate-700/90 active:scale-90"
                          : "cursor-default"
                      } ${isLast ? "ring-1 ring-amber-300/85" : ""}`}
                    >
                      {cell === 1 && (
                        <span
                          className={
                            myIsX
                              ? "text-rose-400 drop-shadow-[0_1px_4px_rgba(244,63,94,0.45)]"
                              : "text-sky-400 drop-shadow-[0_1px_4px_rgba(56,189,248,0.45)]"
                          }
                        >
                          {myGlyph}
                        </span>
                      )}
                      {cell === 2 && (
                        <span
                          className={
                            myIsX
                              ? "text-sky-400 drop-shadow-[0_1px_4px_rgba(56,189,248,0.45)]"
                              : "text-rose-400 drop-shadow-[0_1px_4px_rgba(244,63,94,0.45)]"
                          }
                        >
                          {oppGlyph}
                        </span>
                      )}
                      {isLast && cell !== 0 && (
                        <span className="pointer-events-none absolute bottom-[2px] right-[2px] h-1.5 w-1.5 rounded-full bg-amber-300" />
                      )}
                    </button>
                  );
                })}

                {/* Mini-board victory overlay with winner mark, avatar & account name */}
                {owner !== 0 && (
                  <div
                    className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 backdrop-blur-[1.5px] ${
                      owner === 1
                        ? myIsX
                          ? "bg-rose-950/76 ring-1 ring-rose-400/75"
                          : "bg-sky-950/76 ring-1 ring-sky-400/75"
                        : owner === 2
                          ? myIsX
                            ? "bg-sky-950/76 ring-1 ring-sky-400/75"
                            : "bg-rose-950/76 ring-1 ring-rose-400/75"
                          : "bg-slate-900/72 ring-1 ring-slate-600/60"
                    }`}
                  >
                    {owner === 1 && (
                      <>
                        <span
                          className={`text-[36px] sm:text-[44px] font-black leading-none ${
                            myIsX
                              ? "text-rose-400 drop-shadow-[0_2px_10px_rgba(244,63,94,0.6)]"
                              : "text-sky-400 drop-shadow-[0_2px_10px_rgba(56,189,248,0.6)]"
                          }`}
                        >
                          {myGlyph}
                        </span>
                        <div
                          className={`flex max-w-[96%] items-center gap-1 rounded-full bg-black/55 px-1.5 py-[2px] shadow-sm ring-1 ${
                            myIsX ? "ring-rose-300/45" : "ring-sky-300/45"
                          }`}
                        >
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ${
                              myIsX
                                ? "bg-rose-500/40 ring-rose-300/70"
                                : "bg-sky-500/40 ring-sky-300/70"
                            }`}
                          >
                            {selfAvatar ? (
                              <img
                                src={selfAvatar}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="text-[8px] font-black text-white">
                                {(selfName || "أ").slice(0, 1)}
                              </span>
                            )}
                          </span>
                          <span
                            className="truncate text-[9px] sm:text-[10px] font-extrabold leading-tight text-white"
                            dir="auto"
                          >
                            {selfName}
                          </span>
                        </div>
                      </>
                    )}
                    {owner === 2 && (
                      <>
                        <span
                          className={`text-[36px] sm:text-[44px] font-black leading-none ${
                            myIsX
                              ? "text-sky-400 drop-shadow-[0_2px_10px_rgba(56,189,248,0.6)]"
                              : "text-rose-400 drop-shadow-[0_2px_10px_rgba(244,63,94,0.6)]"
                          }`}
                        >
                          {oppGlyph}
                        </span>
                        <div
                          className={`flex max-w-[96%] items-center gap-1 rounded-full bg-black/55 px-1.5 py-[2px] shadow-sm ring-1 ${
                            myIsX ? "ring-sky-300/45" : "ring-rose-300/45"
                          }`}
                        >
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden rounded-full ring-1 ${
                              myIsX
                                ? "bg-sky-500/40 ring-sky-300/70"
                                : "bg-rose-500/40 ring-rose-300/70"
                            }`}
                          >
                            {oppAvatar ? (
                              <img
                                src={oppAvatar}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="text-[8px] font-black text-white">
                                {(oppName || "خ").slice(0, 1)}
                              </span>
                            )}
                          </span>
                          <span
                            className="truncate text-[9px] sm:text-[10px] font-extrabold leading-tight text-white"
                            dir="auto"
                          >
                            {oppName}
                          </span>
                        </div>
                      </>
                    )}
                    {owner === 3 && (
                      <span className="text-2xl font-black text-slate-400">—</span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Player HUD */}
      <footer
        className={`relative z-20 flex w-full max-w-[430px] items-center justify-between gap-2 transition-all duration-500 ${
          isOver ? "pointer-events-none translate-y-4 opacity-0" : "opacity-100"
        }`}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? "تشغيل الصوت" : "كتم الصوت"}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-slate-700 bg-slate-800/90 text-slate-100 shadow-md transition hover:bg-slate-700 active:scale-95"
          >
            {muted ? <VolumeX className="h-4.5 w-4.5" /> : <Volume2 className="h-4.5 w-4.5" />}
          </button>
          <button
            type="button"
            onClick={() => setConfirmSurrender(true)}
            aria-label="استسلام"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-slate-700 bg-slate-800/90 text-slate-100 shadow-md transition hover:bg-slate-700 active:scale-95"
          >
            <Flag className="h-4.5 w-4.5" />
          </button>
        </div>

        <div
          className={`relative flex min-w-0 items-center gap-2 overflow-hidden rounded-2xl transition-all ${
            myBanner
              ? myIsX
                ? "border border-rose-300/40 px-2.5 py-1 shadow-md"
                : "border border-sky-300/40 px-2.5 py-1 shadow-md"
              : turn === 1
                ? myIsX
                  ? "bg-rose-500/15 px-2.5 py-1 ring-1 ring-rose-400/50"
                  : "bg-sky-500/15 px-2.5 py-1 ring-1 ring-sky-400/50"
                : "px-1 py-0.5"
          }`}
        >
          <PlayerBannerBg src={myBanner} className="opacity-100" overlayClassName="bg-[#0b1220]/60" />
          {turn === 1 && !isOver && (
            <span className="relative z-10 text-base font-black text-amber-300 tabular-nums">
              {timeLeft}
            </span>
          )}
          <span
            className={`relative z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-black ring-1 ${
              myIsX
                ? "bg-rose-500/20 text-rose-300 ring-rose-400/50"
                : "bg-sky-500/20 text-sky-300 ring-sky-400/50"
            }`}
          >
            {mySymbol}
          </span>
          <span className="relative z-10 max-w-[120px] truncate text-sm font-extrabold text-white">
            {selfName}
          </span>
          <PlayerAvatar
            name={selfName}
            photoUrl={selfAvatar}
            frameId={selfFrameId}
            size="sm"
            className="relative z-10 ring-2 ring-white/25"
          />
        </div>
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
          scoreText={`${xWonCount} - ${oWonCount}`}
          surrenderStage={surrenderStage}
          playerName={selfName}
          playerAvatar={selfAvatar}
          playerFrameId={selfFrameId}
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

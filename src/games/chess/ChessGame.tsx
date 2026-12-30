import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Flag } from "lucide-react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useGameReward } from "../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../miniapp/PlayerAvatar";
import { PlayerBannerBg } from "../../miniapp/PlayerBannerBg";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";
import { ChessPieceSvg } from "./ChessPieces";
import {
  applyChessMove,
  createInitialChessState,
  findKing,
  getGameStatus,
  getLegalMoves,
  getMaterialDiff,
  isInCheck,
  pickBotChessMove,
  type ChessMove,
  type ChessPiece,
  type ChessState,
  type PieceType,
  type Square,
} from "./chessEngine";

type Difficulty = "سهل" | "متوسط" | "صعب";

interface ChessGameProps {
  difficulty: Difficulty;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName?: string;
  botAvatar?: string | null;
  onExit: () => void;
}

const FILES = ["A", "B", "C", "D", "E", "F", "G", "H"];
const INITIAL_SECONDS = 600;
const SLIDE_DURATION_MS = 230;

function formatClock(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/* ── Soft, Warm Acoustic Wooden Chess Sounds (no harsh click or buzz) ──────── */
let sharedAudioCtx: AudioContext | null = null;
let sharedSoftNoise: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function getSoftNoise(ctx: AudioContext): AudioBuffer {
  if (!sharedSoftNoise || sharedSoftNoise.sampleRate !== ctx.sampleRate) {
    const len = Math.floor(ctx.sampleRate * 0.045);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
    }
    sharedSoftNoise = buf;
  }
  return sharedSoftNoise;
}

function triggerSoftWoodTap(ctx: AudioContext, start: number, volume = 1, pitch = 1) {
  // Very gentle low-passed velvet tap (no harsh high treble!)
  const noise = ctx.createBufferSource();
  noise.buffer = getSoftNoise(ctx);
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(640 * pitch, start);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.08 * volume, start);
  nGain.gain.exponentialRampToValueAtTime(0.0008, start + 0.028);
  noise.connect(lp);
  lp.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(start);
  noise.stop(start + 0.032);

  // Soft warm hollow wooden thud
  const body = ctx.createOscillator();
  body.type = "sine";
  body.frequency.setValueAtTime(195 * pitch, start);
  body.frequency.exponentialRampToValueAtTime(92 * pitch, start + 0.048);
  const bGain = ctx.createGain();
  bGain.gain.setValueAtTime(0.001, start);
  bGain.gain.linearRampToValueAtTime(0.16 * volume, start + 0.005);
  bGain.gain.exponentialRampToValueAtTime(0.0008, start + 0.056);
  body.connect(bGain);
  bGain.connect(ctx.destination);
  body.start(start);
  body.stop(start + 0.062);
}

function triggerSoftChime(ctx: AudioContext, notes: number[], start: number, step = 0.11) {
  notes.forEach((freq, idx) => {
    const t = start + idx * step;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0008, t);
    g.gain.linearRampToValueAtTime(0.065, t + 0.016);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.34);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.36);
  });
}

function playChessSound(kind: "select" | "move" | "capture" | "check" | "win" | "loss" | "draw") {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  if (kind === "select") {
    triggerSoftWoodTap(ctx, now, 0.35, 1.32);
  } else if (kind === "move") {
    triggerSoftWoodTap(ctx, now, 0.9, 1.0);
  } else if (kind === "capture") {
    triggerSoftWoodTap(ctx, now, 0.95, 1.15);
    triggerSoftWoodTap(ctx, now + 0.036, 0.65, 0.86);
  } else if (kind === "check") {
    triggerSoftWoodTap(ctx, now, 0.85, 1.08);
    triggerSoftChime(ctx, [493.88, 659.25], now + 0.06, 0.09);
  } else if (kind === "win") {
    triggerSoftChime(ctx, [329.63, 392.0, 523.25], now, 0.11);
  } else if (kind === "loss") {
    // Gentle soft descending wood chime when losing/resigning
    triggerSoftWoodTap(ctx, now, 0.7, 0.72);
    triggerSoftChime(ctx, [329.63, 277.18, 220.0], now + 0.08, 0.12);
  } else {
    triggerSoftChime(ctx, [293.66, 293.66], now, 0.14);
  }
}

/* ── Maple & Walnut Board Squares matching IMG_8198 ────────────────────────── */
const LIGHT_SQUARE_STYLE = {
  backgroundColor: "#e2c89c",
  backgroundImage:
    "repeating-linear-gradient(1.5deg, rgba(132,88,42,0.06) 0px, rgba(132,88,42,0.06) 1.5px, transparent 1.5px, transparent 6px), repeating-linear-gradient(-1deg, rgba(255,244,220,0.16) 0px, rgba(255,244,220,0.16) 2px, transparent 2px, transparent 9px)",
};

const DARK_SQUARE_STYLE = {
  backgroundColor: "#54331d",
  backgroundImage:
    "repeating-linear-gradient(-1.2deg, rgba(22,10,4,0.18) 0px, rgba(22,10,4,0.18) 1.5px, transparent 1.5px, transparent 5.5px), repeating-linear-gradient(1.5deg, rgba(145,92,52,0.11) 0px, rgba(145,92,52,0.11) 2px, transparent 2px, transparent 10px)",
};

interface SlidingPieceState {
  piece: ChessPiece;
  from: Square;
  to: Square;
  moved: boolean;
  id: number;
}

export function ChessGame({
  difficulty,
  playerName,
  playerAvatar,
  playerFrameId,
  botName = "𝒍𝒐𝒌𝒊",
  botAvatar,
  onExit,
}: ChessGameProps) {
  const { customBanner } = useGameReward();
  const online = useOnlineMatch();
  const isOnline = online.isOnline;
  const myColor: "w" | "b" = isOnline ? (online.mySlot === 0 ? "w" : "b") : "w";
  const oppName = isOnline ? online.opponent?.name || botName : botName;
  const oppAvatar = isOnline ? online.opponent?.photoUrl || botAvatar : botAvatar;
  const oppFrameId = isOnline ? online.opponent?.frameId || null : null;

  const [state, setState] = useState<ChessState>(createInitialChessState);
  const [selected, setSelected] = useState<Square | null>(null);
  const [whiteTime, setWhiteTime] = useState(INITIAL_SECONDS);
  const [blackTime, setBlackTime] = useState(INITIAL_SECONDS);
  const [confirmResign, setConfirmResign] = useState(false);
  const [outcome, setOutcome] = useState<null | {
    result: "win" | "loss" | "draw";
    reason: string;
  }>(null);
  const [pendingPromo, setPendingPromo] = useState<ChessMove | null>(null);
  const [sliding, setSliding] = useState<SlidingPieceState | null>(null);

  const botTimerRef = useRef<number | null>(null);
  const slideAnimRef = useRef<number | null>(null);
  const slideClearRef = useRef<number | null>(null);
  const slideIdRef = useRef(0);

  const legalMoves = useMemo(
    () => (outcome ? [] : getLegalMoves(state, state.turn)),
    [state, outcome]
  );

  const movesForSelected = useMemo(() => {
    if (!selected || state.turn !== myColor || outcome) return [];
    return legalMoves.filter((m) => m.from.r === selected.r && m.from.c === selected.c);
  }, [selected, legalMoves, state.turn, myColor, outcome]);

  const checkedKing = useMemo(() => {
    if (isInCheck(state.board, state.turn)) {
      return findKing(state.board, state.turn);
    }
    return null;
  }, [state]);

  const { whiteAdv, blackAdv } = useMemo(() => getMaterialDiff(state), [state]);

  const clearTimers = () => {
    if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    if (slideAnimRef.current) window.cancelAnimationFrame(slideAnimRef.current);
    if (slideClearRef.current) window.clearTimeout(slideClearRef.current);
  };

  useEffect(() => clearTimers, []);

  const reset = useCallback(() => {
    clearTimers();
    setState(createInitialChessState());
    setSelected(null);
    setSliding(null);
    setWhiteTime(INITIAL_SECONDS);
    setBlackTime(INITIAL_SECONDS);
    setConfirmResign(false);
    setPendingPromo(null);
    setOutcome(null);
  }, []);

  const onlineRef = useRef(online);
  onlineRef.current = online;

  const commitMove = useCallback((mv: ChessMove, fromRemote = false, remoteState?: ChessState | null) => {
    setState((prev) => {
      const movingPiece = prev.board[mv.from.r]?.[mv.from.c] || null;
      const next = remoteState || applyChessMove(prev, mv);

      if (isOnline && !fromRemote) {
        const nextTurnSlot: 0 | 1 = next.turn === "w" ? 0 : 1;
        onlineRef.current.sendMove(
          "move",
          { move: mv, state: next },
          { nextTurn: nextTurnSlot, state: next as unknown as Record<string, unknown> }
        );
      }

      if (movingPiece) {
        const finalPiece: ChessPiece = mv.promotion
          ? { color: movingPiece.color, type: mv.promotion }
          : movingPiece;
        const id = ++slideIdRef.current;
        setSliding({
          piece: finalPiece,
          from: mv.from,
          to: mv.to,
          moved: false,
          id,
        });
        if (slideAnimRef.current) window.cancelAnimationFrame(slideAnimRef.current);
        if (slideClearRef.current) window.clearTimeout(slideClearRef.current);
        slideAnimRef.current = window.requestAnimationFrame(() => {
          slideAnimRef.current = window.requestAnimationFrame(() => {
            setSliding((curr) => (curr && curr.id === id ? { ...curr, moved: true } : curr));
          });
        });
        slideClearRef.current = window.setTimeout(() => {
          setSliding((curr) => (curr && curr.id === id ? null : curr));
        }, SLIDE_DURATION_MS + 25);
      }

      const status = getGameStatus(next);
      if (status === "checkmate") {
        const didWin = prev.turn === myColor;
        playChessSound(didWin ? "win" : "loss");
        setOutcome({
          result: didWin ? "win" : "loss",
          reason: "كش مات",
        });
        if (isOnline && !fromRemote) {
          online.sendFinish(online.mySlot, "كش مات");
        }
      } else if (status === "stalemate") {
        playChessSound("draw");
        setOutcome({ result: "draw", reason: "تعادل بالحصار" });
        if (isOnline && !fromRemote) {
          online.sendFinish("draw", "تعادل بالحصار");
        }
      } else if (status === "draw") {
        playChessSound("draw");
        setOutcome({ result: "draw", reason: "تعادل" });
        if (isOnline && !fromRemote) {
          online.sendFinish("draw", "تعادل");
        }
      } else if (isInCheck(next.board, next.turn)) {
        playChessSound("check");
      } else if (mv.captured) {
        playChessSound("capture");
      } else {
        playChessSound("move");
      }
      return next;
    });
    setSelected(null);
  }, [isOnline, myColor]);

  const commitMoveRef = useRef(commitMove);
  commitMoveRef.current = commitMove;

  useEffect(() => {
    if (!isOnline) return;
    return onlineRef.current.subscribe((pkt) => {
      if (pkt.type === "rematch_start") {
        reset();
        return;
      }
      if (pkt.type === "event" && pkt.event.kind === "move") {
        // Ignore our own echoed live moves
        if (!pkt.isReplay && pkt.event.fromSlot === onlineRef.current.mySlot) return;
        const payload = pkt.event.payload as { move?: ChessMove; state?: ChessState } | ChessMove | null;
        if (!payload) return;
        const mv = "move" in payload && payload.move ? payload.move : (payload as ChessMove);
        const snap = "state" in payload && payload.state ? payload.state : null;
        if (mv?.from && mv?.to) {
          commitMoveRef.current(mv, true, snap);
        }
      }
    });
  }, [isOnline, reset]);

  useEffect(() => {
    if (!isOnline || online.status !== "finished" || outcome) return;
    if (online.winReason === "forfeit") {
      const iWon = online.winnerSlot === online.mySlot;
      playChessSound(iWon ? "win" : "loss");
      setOutcome({
        result: iWon ? "win" : "loss",
        reason: iWon ? `استسلم ${oppName}` : "اخترت الاستسلام",
      });
    }
  }, [isOnline, online.status, online.winnerSlot, online.winReason, online.mySlot, outcome, oppName]);

  // Clocks tick (respects local player's color in online mode)
  useEffect(() => {
    if (outcome || confirmResign) return;
    const id = window.setInterval(() => {
      if (state.turn === "w") {
        setWhiteTime((t) => {
          if (t <= 1) {
            const iLost = myColor === "w";
            playChessSound(iLost ? "loss" : "win");
            setOutcome({
              result: iLost ? "loss" : "win",
              reason: iLost ? "انتهى وقتك" : `انتهى وقت ${oppName}`,
            });
            return 0;
          }
          return t - 1;
        });
      } else {
        setBlackTime((t) => {
          if (t <= 1) {
            const iLost = myColor === "b";
            playChessSound(iLost ? "loss" : "win");
            setOutcome({
              result: iLost ? "loss" : "win",
              reason: iLost ? "انتهى وقتك" : `انتهى وقت ${oppName}`,
            });
            return 0;
          }
          return t - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.turn, outcome, confirmResign, myColor, oppName]);

  // Bot thinks 2–3 seconds before playing (offline only)
  useEffect(() => {
    if (isOnline || outcome || state.turn !== "b" || pendingPromo || confirmResign) return;
    const thinkMs = 2000 + Math.floor(Math.random() * 1050);
    botTimerRef.current = window.setTimeout(() => {
      const move = pickBotChessMove(state, difficulty);
      if (move) commitMove(move);
    }, thinkMs);
    return () => {
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    };
  }, [isOnline, state, outcome, difficulty, commitMove, pendingPromo, confirmResign]);

  const handleSquareClick = (r: number, c: number) => {
    if (outcome || state.turn !== myColor || pendingPromo || confirmResign) return;

    if (selected) {
      const match = movesForSelected.find((m) => m.to.r === r && m.to.c === c);
      if (match) {
        if (match.promotion) {
          setPendingPromo(match);
        } else {
          commitMove(match);
        }
        return;
      }
    }

    const piece = state.board[r][c];
    if (piece && piece.color === myColor) {
      if (selected?.r === r && selected?.c === c) {
        setSelected(null);
      } else {
        playChessSound("select");
        setSelected({ r, c });
      }
    } else {
      setSelected(null);
    }
  };

  const handleConfirmResign = () => {
    setConfirmResign(false);
    playChessSound("loss");
    setOutcome({ result: "loss", reason: "اخترت الاستسلام" });
    if (isOnline) {
      online.forfeit();
    }
  };

  const isTargetDot = (r: number, c: number) =>
    movesForSelected.some((m) => m.to.r === r && m.to.c === c);

  const isLastMoveSq = (r: number, c: number) =>
    Boolean(
      state.lastMove &&
        ((state.lastMove.from.r === r && state.lastMove.from.c === c) ||
          (state.lastMove.to.r === r && state.lastMove.to.c === c))
    );

  const isGameOver = Boolean(outcome);
  const flipped = myColor === "b";
  const displayRows = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const displayCols = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const oppAdv = myColor === "w" ? blackAdv : whiteAdv;
  const myAdv = myColor === "w" ? whiteAdv : blackAdv;
  const oppTime = myColor === "w" ? blackTime : whiteTime;
  const myTime = myColor === "w" ? whiteTime : blackTime;
  const oppColor: "w" | "b" = myColor === "w" ? "b" : "w";
  // Losing side's King smoothly falls over on checkmate, resign, or timeout!
  const fallenColor =
    outcome?.result === "loss" ? myColor : outcome?.result === "win" ? oppColor : null;

  return (
    <div
      className="loki-wood-bg relative flex h-dvh w-full flex-col items-center justify-center overflow-hidden px-2 text-[#f6ead7] select-none"
      dir="ltr"
    >
      {/* Top Opponent Row */}
      <header
        className={`absolute inset-x-2 top-2.5 z-20 mx-auto max-w-[440px] px-2 transition-all duration-500 ${
          isGameOver
            ? "pointer-events-none -translate-y-4 opacity-0"
            : "translate-y-0 opacity-100"
        }`}
      >
        {(() => {
          const oppBanner = isOnline ? online.opponent?.bannerUrl || null : null;
          return (
            <div
              className={`relative flex items-center justify-between gap-2 overflow-hidden rounded-2xl transition-all ${
                oppBanner ? "border border-[#d7ab71]/35 px-3 py-2 shadow-lg shadow-black/35" : ""
              }`}
            >
              <PlayerBannerBg
                src={oppBanner}
                className="opacity-100"
                overlayClassName="bg-gradient-to-r from-[#180e08]/62 via-[#180e08]/42 to-[#180e08]/72"
              />
              <div className="relative z-10 flex min-w-0 items-center gap-2">
                <PlayerAvatar
                  name={oppName}
                  photoUrl={oppAvatar}
                  frameId={oppFrameId}
                  isBot={!isOnline}
                  size="sm"
                  className="ring-2 ring-[#c99c62]/45 !bg-[#2b1a0e]"
                />
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-extrabold leading-tight text-[#f7ebda] drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]">
                    {oppName}
                  </p>
                  {oppAdv > 0 && (
                    <span className="text-[11px] font-extrabold text-[#d5b38a] tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">
                      +{oppAdv}
                    </span>
                  )}
                </div>
              </div>

              <span
                className={`relative z-10 shrink-0 text-[21px] font-extrabold tracking-tight tabular-nums drop-shadow-[0_1px_5px_rgba(0,0,0,0.75)] ${
                  state.turn === oppColor && !isGameOver ? "text-[#f8ebda]" : "text-[#c4ad92]"
                }`}
              >
                {formatClock(oppTime)}
              </span>
            </div>
          );
        })()}
      </header>

      {/* Carved Walnut Framed Chessboard matching IMG_8198 */}
      <div
        className="relative z-10 w-full max-w-[432px] origin-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          transform: isGameOver ? "translateY(-22vh) scale(0.56)" : "translateY(-3vh) scale(1)",
        }}
      >
        <div
          className="relative rounded-[10px] p-[22px] sm:p-[24px]"
          style={{
            background:
              "repeating-linear-gradient(90deg, rgba(255,205,150,0.035) 0px, rgba(255,205,150,0.035) 2px, transparent 2px, transparent 10px), linear-gradient(145deg, #432a1a 0%, #2d1b10 48%, #1d1109 100%)",
            border: "1.5px solid rgba(206, 162, 108, 0.34)",
            boxShadow: isGameOver
              ? "0 32px 68px rgba(0,0,0,0.75), inset 0 1px 2px rgba(255,223,176,0.22)"
              : "0 24px 55px rgba(0,0,0,0.68), inset 0 1px 2px rgba(255,223,176,0.18), inset 0 -3px 6px rgba(0,0,0,0.6)",
          }}
        >
          {/* Top A–H coordinates */}
          <div className="pointer-events-none absolute inset-x-[22px] top-[5px] flex h-[14px] items-center justify-around sm:inset-x-[24px]">
            {displayCols.map((c) => (
              <span
                key={`top-${c}`}
                className="font-serif text-[10px] font-bold leading-none text-[#d7be96]"
              >
                {FILES[c]}
              </span>
            ))}
          </div>

          {/* Bottom A–H coordinates */}
          <div className="pointer-events-none absolute inset-x-[22px] bottom-[5px] flex h-[14px] items-center justify-around sm:inset-x-[24px]">
            {displayCols.map((c) => (
              <span
                key={`bot-${c}`}
                className="font-serif text-[10px] font-bold leading-none text-[#d7be96]"
              >
                {FILES[c]}
              </span>
            ))}
          </div>

          {/* Left 8–1 coordinates */}
          <div className="pointer-events-none absolute inset-y-[22px] left-[5px] flex w-[13px] flex-col items-center justify-around sm:inset-y-[24px]">
            {displayRows.map((r) => (
              <span
                key={`left-${r}`}
                className="font-serif text-[10px] font-bold leading-none text-[#d7be96]"
              >
                {8 - r}
              </span>
            ))}
          </div>

          {/* Right 8–1 coordinates */}
          <div className="pointer-events-none absolute inset-y-[22px] right-[5px] flex w-[13px] flex-col items-center justify-around sm:inset-y-[24px]">
            {displayRows.map((r) => (
              <span
                key={`right-${r}`}
                className="font-serif text-[10px] font-bold leading-none text-[#d7be96]"
              >
                {8 - r}
              </span>
            ))}
          </div>

          {/* Thin pale maple inner pinstripe border + 8x8 grid */}
          <div className="rounded-[2px] border-[2px] border-[#d6ba8b] p-[1px] shadow-[inset_0_0_0_1px_rgba(32,16,6,0.75)]">
            <div
              className="relative grid aspect-square w-full grid-cols-8 grid-rows-8 overflow-hidden"
              dir="ltr"
            >
              {displayRows.map((r) =>
                displayCols.map((c) => {
                  const isLight = (r + c) % 2 === 0;
                  const piece = state.board[r][c];
                  const isSel = selected?.r === r && selected?.c === c;
                  const isLast = isLastMoveSq(r, c);
                  const isKingChecked = checkedKing?.r === r && checkedKing?.c === c;
                  const hasDot = isTargetDot(r, c);
                  const isCaptureTarget = hasDot && Boolean(piece);
                  const hideForSlide = Boolean(
                    sliding && sliding.to.r === r && sliding.to.c === c
                  );
                  const isFallen = Boolean(
                    fallenColor &&
                      piece &&
                      piece.color === fallenColor &&
                      piece.type === "k"
                  );

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      disabled={isGameOver}
                      onClick={() => handleSquareClick(r, c)}
                      aria-label={`${FILES[c]}${8 - r}`}
                      style={isLight ? LIGHT_SQUARE_STYLE : DARK_SQUARE_STYLE}
                      className="relative flex cursor-pointer items-center justify-center p-[1px] focus:outline-none disabled:cursor-default"
                    >
                      {isKingChecked && (
                        <span className="pointer-events-none absolute inset-0 bg-[#c93628]/72" />
                      )}
                      {!isKingChecked && isSel && (
                        <span className="pointer-events-none absolute inset-0 bg-[#f0be42]/56" />
                      )}
                      {!isKingChecked && !isSel && isLast && (
                        <span
                          className="pointer-events-none absolute inset-0"
                          style={{
                            backgroundColor: isLight
                              ? "rgba(232, 184, 68, 0.44)"
                              : "rgba(222, 170, 56, 0.38)",
                          }}
                        />
                      )}

                      {piece && !hideForSlide && (
                        <div
                          className="relative z-10 h-[96%] w-[96%] transition-transform duration-700 ease-[cubic-bezier(0.34,1.35,0.64,1)]"
                          style={{
                            transformOrigin: "62% 84%",
                            transform: isFallen
                              ? "rotate(84deg) translateY(8%)"
                              : isSel
                                ? "scale(1.07)"
                                : "none",
                          }}
                        >
                          <ChessPieceSvg type={piece.type} color={piece.color} />
                        </div>
                      )}

                      {hasDot && !isCaptureTarget && (
                        <span className="pointer-events-none absolute z-20 h-[27%] w-[27%] rounded-full bg-[#24160b]/45" />
                      )}
                      {isCaptureTarget && (
                        <span className="pointer-events-none absolute inset-[3px] z-20 rounded-full border-[3.5px] border-[#24160b]/48" />
                      )}
                    </button>
                  );
                })
              )}

              {/* Smoothly sliding piece overlay */}
              {sliding && (
                <div
                  style={{
                    width: "12.5%",
                    height: "12.5%",
                    transform: `translate(${
                      (flipped
                        ? 7 - (sliding.moved ? sliding.to.c : sliding.from.c)
                        : sliding.moved
                          ? sliding.to.c
                          : sliding.from.c) * 100
                    }%, ${
                      (flipped
                        ? 7 - (sliding.moved ? sliding.to.r : sliding.from.r)
                        : sliding.moved
                          ? sliding.to.r
                          : sliding.from.r) * 100
                    }%)`,
                    transition: `transform ${SLIDE_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
                  }}
                  className="pointer-events-none absolute left-0 top-0 z-30 flex items-center justify-center p-[1px]"
                >
                  <ChessPieceSvg
                    type={sliding.piece.type}
                    color={sliding.piece.color}
                    className="h-[96%] w-[96%]"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Player Row + Controls */}
      <div
        className={`absolute inset-x-2 bottom-3 z-20 mx-auto max-w-[440px] space-y-3 px-2 transition-all duration-500 ${
          isGameOver
            ? "pointer-events-none translate-y-4 opacity-0"
            : "translate-y-0 opacity-100"
        }`}
      >
        {(() => {
          const myBanner = online.isSpectator
            ? online.me?.bannerUrl || null
            : (isOnline ? online.me?.bannerUrl : null) || customBanner;
          return (
            <div
              className={`relative flex items-center justify-between gap-2 overflow-hidden rounded-2xl transition-all ${
                myBanner
                  ? "border border-[#d7ab71]/35 px-3 py-2 shadow-lg shadow-black/35"
                  : ""
              }`}
            >
              <PlayerBannerBg
                src={myBanner}
                className="opacity-100"
                overlayClassName="bg-gradient-to-r from-[#180e08]/62 via-[#180e08]/42 to-[#180e08]/72"
              />

              <div className="relative z-10 flex min-w-0 items-center gap-2.5">
                <PlayerAvatar
                  name={playerName}
                  photoUrl={playerAvatar}
                  frameId={playerFrameId}
                  size="sm"
                  className="ring-2 ring-[#c99c62]/45 !bg-[#2b1a0e]"
                />
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-extrabold leading-tight text-[#f7ebda] drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]">
                    {playerName || "انت"}
                  </p>
                  {myAdv > 0 && (
                    <span className="text-[11px] font-extrabold text-[#f2cb8b] tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">
                      +{myAdv}
                    </span>
                  )}
                </div>
              </div>

              <span
                className={`relative z-10 shrink-0 text-[21px] font-extrabold tracking-tight tabular-nums drop-shadow-[0_1px_5px_rgba(0,0,0,0.75)] ${
                  state.turn === myColor && !isGameOver ? "text-[#f8ebda]" : "text-[#d5be9e]"
                }`}
              >
                {formatClock(myTime)}
              </span>
            </div>
          );
        })()}

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setConfirmResign(true)}
            aria-label="استسلام"
            className="flex cursor-pointer items-center gap-1.5 rounded-full border border-[#6e523a]/50 bg-[#3a281b] px-4 py-2 text-xs font-extrabold text-[#f2dec2] shadow-md transition hover:bg-[#493323] active:scale-95"
          >
            <Flag className="h-4 w-4 text-[#d7ab71]" />
            <span>استسلام</span>
          </button>
        </div>
      </div>

      {/* Shared Floating-Board End Screen */}
      {outcome && (
        <GameEndScreen
          hasLiveShrunkBoard
          outcome={outcome.result}
          reason={outcome.reason}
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

      {/* Promotion Picker Modal */}
      {pendingPromo && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/58 px-5">
          <div
            className="w-full max-w-xs rounded-[20px] border border-[#5a402b] bg-[#2b1e14] p-5 text-center shadow-2xl"
            dir="rtl"
          >
            <h2 className="text-xl font-black text-[#f6e8d4]">ترقية البيدق</h2>
            <p className="mt-1 text-sm font-semibold text-[#d6bfa0]">اختر القطعة الجديدة</p>
            <div className="mt-4 grid grid-cols-4 gap-2">
              {(["q", "r", "b", "n"] as PieceType[]).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => {
                    const mv = { ...pendingPromo, promotion: pt };
                    setPendingPromo(null);
                    commitMove(mv);
                  }}
                  className="loki-wood-btn-dark flex aspect-square cursor-pointer items-center justify-center rounded-2xl p-2 active:scale-95"
                >
                  <ChessPieceSvg type={pt} color={myColor} />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <SurrenderConfirmModal
        open={confirmResign}
        onCancel={() => setConfirmResign(false)}
        onConfirm={handleConfirmResign}
      />
    </div>
  );
}

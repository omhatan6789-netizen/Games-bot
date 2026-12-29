import { useCallback, useEffect, useRef, useState } from "react";
import { Flag, RotateCcw } from "lucide-react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useGameReward } from "../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../miniapp/PlayerAvatar";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";

type Difficulty = "سهل" | "متوسط" | "صعب";
const ROWS = 4;
const COLS = 4;

interface EdgeMove {
  kind: "h" | "v";
  r: number;
  c: number;
}

interface DotsState {
  h: number[][];
  v: number[][];
  boxes: number[][];
  scores: [number, number];
}

function initialDots(): DotsState {
  return {
    h: Array.from({ length: ROWS + 1 }, () => Array(COLS).fill(0)),
    v: Array.from({ length: ROWS }, () => Array(COLS + 1).fill(0)),
    boxes: Array.from({ length: ROWS }, () => Array(COLS).fill(0)),
    scores: [0, 0],
  };
}

function listOpenEdges(s: DotsState): EdgeMove[] {
  const out: EdgeMove[] = [];
  for (let y = 0; y <= ROWS; y++) {
    for (let x = 0; x < COLS; x++) if (!s.h[y][x]) out.push({ kind: "h", r: y, c: x });
  }
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x <= COLS; x++) if (!s.v[y][x]) out.push({ kind: "v", r: y, c: x });
  }
  return out;
}

function countSides(s: DotsState, r: number, c: number): number {
  return (s.h[r][c] ? 1 : 0) + (s.h[r + 1][c] ? 1 : 0) + (s.v[r][c] ? 1 : 0) + (s.v[r][c + 1] ? 1 : 0);
}

function applyEdge(s: DotsState, e: EdgeMove, p: 1 | 2): { next: DotsState; closed: number } {
  const next: DotsState = {
    h: s.h.map((row) => row.slice()),
    v: s.v.map((row) => row.slice()),
    boxes: s.boxes.map((row) => row.slice()),
    scores: [s.scores[0], s.scores[1]],
  };
  next[e.kind][e.r][e.c] = p;
  let closed = 0;
  for (let a = 0; a < ROWS; a++) {
    for (let b = 0; b < COLS; b++) {
      if (
        !next.boxes[a][b] &&
        next.h[a][b] &&
        next.h[a + 1][b] &&
        next.v[a][b] &&
        next.v[a][b + 1]
      ) {
        next.boxes[a][b] = p;
        next.scores[p - 1]++;
        closed++;
      }
    }
  }
  return { next, closed };
}

function pickBotEdge(s: DotsState, difficulty: Difficulty): EdgeMove | null {
  const edges = listOpenEdges(s);
  if (!edges.length) return null;
  if (difficulty === "سهل") {
    return edges[Math.floor(Math.random() * edges.length)];
  }
  const scoring = edges.filter((e) => applyEdge(s, e, 2).closed > 0);
  if (scoring.length) return scoring[Math.floor(Math.random() * scoring.length)];

  if (difficulty === "متوسط") {
    const safe = edges.filter((e) => {
      const { next } = applyEdge(s, e, 2);
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (!next.boxes[r][c] && countSides(next, r, c) === 3) return false;
        }
      }
      return true;
    });
    const pool = safe.length ? safe : edges;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  let bestScore = Infinity;
  let bestMoves: EdgeMove[] = [];
  for (const e of edges) {
    const { next } = applyEdge(s, e, 2);
    let gives = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!next.boxes[r][c] && countSides(next, r, c) === 3) gives++;
      }
    }
    if (gives < bestScore) {
      bestScore = gives;
      bestMoves = [e];
    } else if (gives === bestScore) {
      bestMoves.push(e);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

interface DotsAndBoxesGameProps {
  difficulty: Difficulty;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName?: string;
  botAvatar?: string | null;
  onExit: () => void;
}

export function DotsAndBoxesGame({
  difficulty,
  playerName,
  playerAvatar,
  playerFrameId,
  botName = "𝒍𝒐𝒌𝒊",
  botAvatar,
  onExit,
}: DotsAndBoxesGameProps) {
  const { customBanner } = useGameReward();
  const online = useOnlineMatch();
  const isOnline = online.isOnline;
  const oppName = isOnline ? online.opponent?.name || botName : botName;
  const oppAvatar = isOnline ? online.opponent?.photoUrl || botAvatar : botAvatar;
  const oppFrameId = isOnline ? online.opponent?.frameId || null : null;

  const [state, setState] = useState<DotsState>(initialDots);
  const [turn, setTurn] = useState<1 | 2>(() =>
    online.isOnline ? (online.turn === online.mySlot ? 1 : 2) : 1
  );
  const [finished, setFinished] = useState(false);
  const [surrendered, setSurrendered] = useState(false);
  const [oppSurrendered, setOppSurrendered] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);

  const reset = useCallback(() => {
    setState(initialDots());
    setTurn(1);
    setFinished(false);
    setSurrendered(false);
    setOppSurrendered(false);
    setConfirmSurrender(false);
  }, []);

  const playMove = useCallback(
    (e: EdgeMove, p: 1 | 2, fromRemote = false) => {
      setState((prev) => {
        if (prev[e.kind][e.r][e.c] !== 0) return prev;
        const { next, closed } = applyEdge(prev, e, p);
        const total = next.scores[0] + next.scores[1];
        const nextTurnLocal: 1 | 2 = closed > 0 ? p : p === 1 ? 2 : 1;
        if (isOnline && p === 1 && !fromRemote) {
          const nextTurnSlot: 0 | 1 =
            nextTurnLocal === 1 ? online.mySlot : online.mySlot === 0 ? 1 : 0;
          online.sendMove("edge", e, { nextTurn: nextTurnSlot });
          if (total >= ROWS * COLS) {
            const wSlot: 0 | 1 | "draw" =
              next.scores[0] > next.scores[1]
                ? online.mySlot
                : next.scores[1] > next.scores[0]
                  ? online.mySlot === 0
                    ? 1
                    : 0
                  : "draw";
            online.sendFinish(wSlot, "اكتملت جميع المربعات");
          }
        }
        if (total >= ROWS * COLS) {
          setFinished(true);
        } else if (closed === 0) {
          setTurn(p === 1 ? 2 : 1);
        }
        return next;
      });
    },
    [isOnline, online]
  );

  const playMoveRef = useRef(playMove);
  playMoveRef.current = playMove;

  useEffect(() => {
    if (!isOnline) return;
    return online.subscribe((pkt) => {
      if (pkt.type === "rematch_start") {
        reset();
        setTurn(pkt.turn === online.mySlot ? 1 : 2);
        return;
      }
      if (pkt.type === "event" && pkt.event.kind === "edge") {
        const mv = pkt.event.payload as EdgeMove | null;
        if (!mv) return;
        const actor: 1 | 2 = pkt.event.fromSlot === online.mySlot ? 1 : 2;
        playMoveRef.current(mv, actor, true);
      }
    });
  }, [isOnline, online, reset]);

  useEffect(() => {
    if (!isOnline || online.status !== "finished" || finished) return;
    if (online.winReason === "forfeit") {
      if (online.winnerSlot === online.mySlot) setOppSurrendered(true);
      else setSurrendered(true);
      setFinished(true);
    }
  }, [isOnline, online.status, online.winnerSlot, online.winReason, online.mySlot, finished]);

  useEffect(() => {
    if (isOnline || finished || turn !== 2) return;
    const id = window.setTimeout(() => {
      const move = pickBotEdge(state, difficulty);
      if (move) playMove(move, 2);
    }, 520);
    return () => window.clearTimeout(id);
  }, [isOnline, state, turn, finished, difficulty, playMove]);

  const cell = 64;
  const pad = 24;
  const size = COLS * cell + pad * 2;
  const winner: 1 | 2 | "draw" = oppSurrendered
    ? 1
    : surrendered
      ? 2
      : state.scores[0] > state.scores[1]
        ? 1
        : state.scores[1] > state.scores[0]
          ? 2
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
              turn === 1 && !finished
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
              <PlayerAvatar
                name={playerName}
                photoUrl={playerAvatar}
                frameId={playerFrameId}
                size="xs"
              />
              <span className="truncate text-[11px] font-extrabold drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{playerName || "انت"}</span>
            </div>
            <span className="relative z-10 shrink-0 text-sm font-black text-[#f2cb8b] tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{state.scores[0]}</span>
          </div>

          <div
            className={`flex min-w-0 items-center justify-between gap-1.5 rounded-xl border px-2 py-1.5 transition ${
              turn === 2 && !finished
                ? "border-[#d4503f] bg-[#462119]/90 shadow-lg shadow-black/40"
                : "border-[#6b472b]/65 bg-[#2f1e12]/90"
            }`}
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <PlayerAvatar name={oppName} photoUrl={oppAvatar} frameId={oppFrameId} isBot={!isOnline} size="xs" />
              <span className="truncate text-[11px] font-extrabold">{oppName}</span>
            </div>
            <span className="shrink-0 text-sm font-black text-[#eb7f70] tabular-nums">{state.scores[1]}</span>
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
          {turn === 1 ? "دورك — ارسم خطًا لإغلاق المربع" : `${botName} يرسم...`}
        </p>

        <div className="loki-wood-board-frame flex justify-center rounded-[28px] p-3">
          <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[330px] select-none">
            {state.boxes.map((row, r) =>
              row.map((owner, c) =>
                owner ? (
                  <rect
                    key={`box-${r}-${c}`}
                    x={pad + c * cell + 5}
                    y={pad + r * cell + 5}
                    width={cell - 10}
                    height={cell - 10}
                    rx={12}
                    fill={owner === 1 ? "rgba(223,178,107,0.34)" : "rgba(212,80,63,0.34)"}
                  />
                ) : null
              )
            )}

            {state.h.map((row, r) =>
              row.map((owner, c) => {
                const x1 = pad + c * cell;
                const y1 = pad + r * cell;
                return (
                  <g
                    key={`h-${r}-${c}`}
                    onClick={() => !finished && turn === 1 && !owner && playMove({ kind: "h", r, c }, 1)}
                    className={!finished && turn === 1 && !owner ? "cursor-pointer" : ""}
                  >
                    <line x1={x1} y1={y1} x2={x1 + cell} y2={y1} stroke="transparent" strokeWidth={22} />
                    <line
                      x1={x1 + 6}
                      y1={y1}
                      x2={x1 + cell - 6}
                      y2={y1}
                      stroke={owner === 1 ? "#dfb26b" : owner === 2 ? "#d4503f" : "#5e3d24"}
                      strokeWidth={owner ? 7 : 5}
                      strokeLinecap="round"
                    />
                  </g>
                );
              })
            )}

            {state.v.map((row, r) =>
              row.map((owner, c) => {
                const x1 = pad + c * cell;
                const y1 = pad + r * cell;
                return (
                  <g
                    key={`v-${r}-${c}`}
                    onClick={() => !finished && turn === 1 && !owner && playMove({ kind: "v", r, c }, 1)}
                    className={!finished && turn === 1 && !owner ? "cursor-pointer" : ""}
                  >
                    <line x1={x1} y1={y1} x2={x1} y2={y1 + cell} stroke="transparent" strokeWidth={22} />
                    <line
                      x1={x1}
                      y1={y1 + 6}
                      x2={x1}
                      y2={y1 + cell - 6}
                      stroke={owner === 1 ? "#dfb26b" : owner === 2 ? "#d4503f" : "#5e3d24"}
                      strokeWidth={owner ? 7 : 5}
                      strokeLinecap="round"
                    />
                  </g>
                );
              })
            )}

            {Array.from({ length: ROWS + 1 }).map((_, r) =>
              Array.from({ length: COLS + 1 }).map((_, c) => (
                <circle key={`dot-${r}-${c}`} cx={pad + c * cell} cy={pad + r * cell} r={6} fill="#f5e6d3" />
              ))
            )}
          </svg>
        </div>
      </div>

      <button
        type="button"
        onClick={reset}
        className={`loki-wood-btn-dark absolute bottom-6 z-20 flex w-[calc(100%-2rem)] max-w-md cursor-pointer items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold transition active:scale-[0.985] ${
          finished ? "pointer-events-none translate-y-4 opacity-0" : "opacity-100"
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
          setFinished(true);
          if (isOnline) online.forfeit();
        }}
      />

      {finished && (
        <GameEndScreen
          hasLiveShrunkBoard
          outcome={winner === "draw" ? "draw" : winner === 1 ? "win" : "loss"}
          reason={
            oppSurrendered
              ? `استسلم ${oppName}!`
              : surrendered
                ? "اخترت الاستسلام"
                : winner === 1
                  ? "أغلقت أكبر عدد من المربعات"
                  : winner === "draw"
                    ? `تساويت مع ${oppName}`
                    : `تفوق ${oppName} بعدد المربعات`
          }
          scoreText={`${state.scores[0]} - ${state.scores[1]}`}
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

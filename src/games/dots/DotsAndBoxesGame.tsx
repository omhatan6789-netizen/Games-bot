import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Flag, RotateCcw } from "lucide-react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useGameReward } from "../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../miniapp/PlayerAvatar";
import { PlayerBannerBg } from "../../miniapp/PlayerBannerBg";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";

type Difficulty = "سهل" | "متوسط" | "صعب";

const SLOT_COLORS = [
  { line: "#dfb26b", fill: "rgba(223,178,107,0.34)", text: "#f2cb8b" },
  { line: "#d4503f", fill: "rgba(212,80,63,0.34)", text: "#eb7f70" },
  { line: "#48b89f", fill: "rgba(72,184,159,0.34)", text: "#7ee8cf" },
  { line: "#8f7ef6", fill: "rgba(143,126,246,0.34)", text: "#c4baff" },
];

interface EdgeMove {
  kind: "h" | "v";
  r: number;
  c: number;
}

interface DotsState {
  rows: number;
  cols: number;
  h: number[][];
  v: number[][];
  boxes: number[][];
  scores: Record<number, number>;
}

function initialDots(rows: number, cols: number): DotsState {
  return {
    rows,
    cols,
    h: Array.from({ length: rows + 1 }, () => Array(cols).fill(-1)),
    v: Array.from({ length: rows }, () => Array(cols + 1).fill(-1)),
    boxes: Array.from({ length: rows }, () => Array(cols).fill(-1)),
    scores: {},
  };
}

function listOpenEdges(s: DotsState): EdgeMove[] {
  const out: EdgeMove[] = [];
  for (let y = 0; y <= s.rows; y++) {
    for (let x = 0; x < s.cols; x++) if (s.h[y][x] < 0) out.push({ kind: "h", r: y, c: x });
  }
  for (let y = 0; y < s.rows; y++) {
    for (let x = 0; x <= s.cols; x++) if (s.v[y][x] < 0) out.push({ kind: "v", r: y, c: x });
  }
  return out;
}

function countSides(s: DotsState, r: number, c: number): number {
  return (
    (s.h[r][c] >= 0 ? 1 : 0) +
    (s.h[r + 1][c] >= 0 ? 1 : 0) +
    (s.v[r][c] >= 0 ? 1 : 0) +
    (s.v[r][c + 1] >= 0 ? 1 : 0)
  );
}

function applyEdge(
  s: DotsState,
  e: EdgeMove,
  ownerSlot: number
): { next: DotsState; closed: number } {
  const next: DotsState = {
    rows: s.rows,
    cols: s.cols,
    h: s.h.map((row) => row.slice()),
    v: s.v.map((row) => row.slice()),
    boxes: s.boxes.map((row) => row.slice()),
    scores: { ...s.scores },
  };
  next[e.kind][e.r][e.c] = ownerSlot;
  let closed = 0;
  for (let a = 0; a < s.rows; a++) {
    for (let b = 0; b < s.cols; b++) {
      if (
        next.boxes[a][b] < 0 &&
        next.h[a][b] >= 0 &&
        next.h[a + 1][b] >= 0 &&
        next.v[a][b] >= 0 &&
        next.v[a][b + 1] >= 0
      ) {
        next.boxes[a][b] = ownerSlot;
        next.scores[ownerSlot] = (next.scores[ownerSlot] || 0) + 1;
        closed++;
      }
    }
  }
  return { next, closed };
}

function pickBotEdge(s: DotsState, difficulty: Difficulty): EdgeMove | null {
  const edges = listOpenEdges(s);
  if (!edges.length) return null;
  if (difficulty === "سهل") return edges[Math.floor(Math.random() * edges.length)];
  const scoring = edges.filter((e) => applyEdge(s, e, 1).closed > 0);
  if (scoring.length) return scoring[Math.floor(Math.random() * scoring.length)];
  if (difficulty === "متوسط") {
    const safe = edges.filter((e) => {
      const { next } = applyEdge(s, e, 1);
      for (let r = 0; r < s.rows; r++) {
        for (let c = 0; c < s.cols; c++) {
          if (next.boxes[r][c] < 0 && countSides(next, r, c) === 3) return false;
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
    const { next } = applyEdge(s, e, 1);
    let gives = 0;
    for (let r = 0; r < s.rows; r++) {
      for (let c = 0; c < s.cols; c++) {
        if (next.boxes[r][c] < 0 && countSides(next, r, c) === 3) gives++;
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

  const activePlayers = useMemo(() => {
    if (!isOnline) return [];
    return online.players
      .map((p, idx) => (p ? { ...p, slot: idx } : null))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [isOnline, online.players]);

  const playerCount = isOnline ? Math.max(2, activePlayers.length) : 2;
  const mySlot = isOnline ? online.myIndex : 0;
  const gridSize = playerCount >= 3 ? 5 : 4;

  const [state, setState] = useState<DotsState>(() => initialDots(gridSize, gridSize));
  const [turnSlot, setTurnSlot] = useState<number>(() =>
    online.isOnline ? online.turnIndex : 0
  );
  const [finished, setFinished] = useState(false);
  const [surrendered, setSurrendered] = useState(false);
  const [oppSurrendered, setOppSurrendered] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);

  // Adjust grid when player count settles before first move.
  useEffect(() => {
    if (!isOnline) return;
    const anyTaken = Object.keys(state.scores).length > 0 || state.h.some((r) => r.some((v) => v >= 0));
    if (!anyTaken && state.rows !== gridSize) {
      setState(initialDots(gridSize, gridSize));
    }
  }, [isOnline, gridSize, state.rows, state.scores, state.h]);

  const getNextSlot = useCallback(
    (curr: number): number => {
      if (!isOnline) return curr === 0 ? 1 : 0;
      const slots = activePlayers.map((p) => p.slot).sort((a, b) => a - b);
      if (slots.length < 2) return curr;
      const pos = slots.indexOf(curr);
      return slots[(pos + 1) % slots.length];
    },
    [isOnline, activePlayers]
  );

  const reset = useCallback(
    (nextTurn = 0) => {
      setState(initialDots(gridSize, gridSize));
      setTurnSlot(nextTurn);
      setFinished(false);
      setSurrendered(false);
      setOppSurrendered(false);
      setConfirmSurrender(false);
    },
    [gridSize]
  );

  const onlineRef = useRef(online);
  onlineRef.current = online;

  const playMove = useCallback(
    (e: EdgeMove, ownerSlot: number, fromRemote = false) => {
      setState((prev) => {
        if (prev[e.kind][e.r][e.c] >= 0) return prev;
        const { next, closed } = applyEdge(prev, e, ownerSlot);
        const total = Object.values(next.scores).reduce((sum, n) => sum + n, 0);
        const totalBoxes = next.rows * next.cols;
        const nextSlot = closed > 0 ? ownerSlot : getNextSlot(ownerSlot);

        if (isOnline && !fromRemote) {
          onlineRef.current.sendMove("edge", e, { nextTurn: nextSlot });
          if (total >= totalBoxes) {
            const entries = Object.entries(next.scores).sort((a, b) => b[1] - a[1]);
            const topScore = entries[0]?.[1] ?? 0;
            const tied = entries.filter((x) => x[1] === topScore);
            const wSlot: number | "draw" = tied.length > 1 ? "draw" : Number(entries[0][0]);
            onlineRef.current.sendFinish(wSlot, "اكتملت جميع المربعات");
          }
        }
        if (total >= totalBoxes) {
          setFinished(true);
        } else if (closed === 0) {
          setTurnSlot(nextSlot);
        }
        return next;
      });
    },
    [isOnline, getNextSlot]
  );

  const playMoveRef = useRef(playMove);
  playMoveRef.current = playMove;

  useEffect(() => {
    if (!isOnline) return;
    return onlineRef.current.subscribe((pkt) => {
      if (pkt.type === "rematch_start") {
        reset(pkt.turn);
        return;
      }
      if (pkt.type === "event" && pkt.event.kind === "edge") {
        if (!pkt.isReplay && pkt.event.fromSlot === onlineRef.current.myIndex) return;
        const mv = pkt.event.payload as EdgeMove | null;
        if (!mv) return;
        playMoveRef.current(mv, pkt.event.fromSlot, true);
      }
    });
  }, [isOnline, reset]);

  useEffect(() => {
    if (!isOnline || online.status !== "finished" || finished) return;
    if (online.winReason === "forfeit") {
      if (online.winnerSlot === mySlot) setOppSurrendered(true);
      else setSurrendered(true);
      setFinished(true);
    }
  }, [isOnline, online.status, online.winnerSlot, online.winReason, mySlot, finished]);

  useEffect(() => {
    if (isOnline || finished || turnSlot !== 1) return;
    const id = window.setTimeout(() => {
      const move = pickBotEdge(state, difficulty);
      if (move) playMove(move, 1);
    }, 520);
    return () => window.clearTimeout(id);
  }, [isOnline, state, turnSlot, finished, difficulty, playMove]);

  const cell = state.cols === 5 ? 54 : 64;
  const pad = 22;
  const size = state.cols * cell + pad * 2;
  const myScore = state.scores[mySlot] || 0;
  const oppScore = isOnline
    ? activePlayers
        .filter((p) => p.slot !== mySlot)
        .reduce((max, p) => Math.max(max, state.scores[p.slot] || 0), 0)
    : state.scores[1] || 0;

  const currentActorName = isOnline
    ? activePlayers.find((p) => p.slot === turnSlot)?.name || "لاعب"
    : botName;
  const oppLeader = isOnline
    ? [...activePlayers]
        .filter((p) => p.slot !== mySlot)
        .sort((a, b) => (state.scores[b.slot] || 0) - (state.scores[a.slot] || 0))[0]
    : null;
  const oppName = oppLeader?.name || botName;
  const oppAvatar = oppLeader?.photoUrl || botAvatar;
  const oppFrameId = oppLeader?.frameId || null;

  const outcome: "win" | "loss" | "draw" = oppSurrendered
    ? "win"
    : surrendered
      ? "loss"
      : myScore > oppScore
        ? "win"
        : myScore < oppScore
          ? "loss"
          : "draw";

  const isMyTurn = !online.isSpectator && turnSlot === mySlot;

  return (
    <div
      className="loki-wood-bg dark relative flex h-dvh flex-col items-center justify-center overflow-hidden px-3 text-[#f6ead7]"
      dir="rtl"
    >
      <div
        className={`absolute left-1/2 top-3 z-20 w-[calc(100%-1.5rem)] max-w-[430px] -translate-x-1/2 space-y-2 transition-all duration-500 ${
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
          <span className="rounded-full border border-[#c99c62]/40 bg-[#2f1e12]/90 px-3 py-1 text-[11px] font-extrabold text-[#f2d4a3] tabular-nums">
            {isOnline ? `${playerCount} لاعبين` : difficulty}
          </span>
        </div>

        <div
          className={`grid gap-1.5 ${
            playerCount >= 4 ? "grid-cols-2" : playerCount === 3 ? "grid-cols-3" : "grid-cols-2"
          }`}
        >
          {isOnline ? (
            activePlayers.map((p) => {
              const palette = SLOT_COLORS[p.slot % SLOT_COLORS.length];
              const active = turnSlot === p.slot && !finished;
              const pBanner =
                p.bannerUrl ||
                (!online.isSpectator && p.slot === online.myIndex ? customBanner : null);
              return (
                <div
                  key={p.slot}
                  style={{
                    borderColor: active ? palette.line : "rgba(107,71,43,0.65)",
                    backgroundColor: active ? palette.fill : "rgba(47,30,18,0.9)",
                  }}
                  className="relative flex min-w-0 items-center justify-between gap-1.5 overflow-hidden rounded-xl border px-2 py-1.5 transition"
                >
                  <PlayerBannerBg src={pBanner} className="opacity-100" overlayClassName="bg-[#1a0f08]/58" />
                  <div className="relative z-10 flex min-w-0 items-center gap-1.5">
                    <PlayerAvatar
                      name={p.name}
                      photoUrl={p.photoUrl}
                      frameId={p.frameId}
                      size="xs"
                      className="!h-6 !w-6"
                    />
                    <span className="truncate text-[10px] font-extrabold drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{p.name}</span>
                  </div>
                  <span
                    className="relative z-10 shrink-0 text-sm font-black tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]"
                    style={{ color: palette.text }}
                  >
                    {state.scores[p.slot] || 0}
                  </span>
                </div>
              );
            })
          ) : (
            <>
              <div
                className={`relative flex min-w-0 items-center justify-between gap-1.5 overflow-hidden rounded-xl border px-2 py-1.5 transition ${
                  turnSlot === 0 && !finished
                    ? "border-[#d7ab71] bg-[#4b311d]/90"
                    : "border-[#6b472b]/65 bg-[#2f1e12]/90"
                }`}
              >
                <PlayerBannerBg src={customBanner} className="opacity-100" overlayClassName="bg-[#1a0f08]/58" />
                <div className="relative z-10 flex min-w-0 items-center gap-1.5">
                  <PlayerAvatar name={playerName} photoUrl={playerAvatar} frameId={playerFrameId} size="xs" />
                  <span className="truncate text-[11px] font-extrabold drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{playerName || "انت"}</span>
                </div>
                <span className="relative z-10 shrink-0 text-sm font-black text-[#f2cb8b] tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)]">{state.scores[0] || 0}</span>
              </div>

              <div
                className={`flex min-w-0 items-center justify-between gap-1.5 rounded-xl border px-2 py-1.5 transition ${
                  turnSlot === 1 && !finished
                    ? "border-[#d4503f] bg-[#462119]/90"
                    : "border-[#6b472b]/65 bg-[#2f1e12]/90"
                }`}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <PlayerAvatar name={botName} photoUrl={botAvatar} isBot size="xs" />
                  <span className="truncate text-[11px] font-extrabold">{botName}</span>
                </div>
                <span className="shrink-0 text-sm font-black text-[#eb7f70] tabular-nums">{state.scores[1] || 0}</span>
              </div>
            </>
          )}
        </div>
      </div>

      <div
        className="relative z-10 mt-10 w-full max-w-md space-y-2.5 origin-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          transform: finished ? "translateY(-22vh) scale(0.58)" : "translateY(0) scale(1)",
        }}
      >
        <p
          className={`text-center text-sm font-extrabold text-[#f2d4a3] transition-opacity duration-300 ${
            finished ? "opacity-0" : "opacity-100"
          }`}
        >
          {isMyTurn ? "دورك — ارسم خطًا لإغلاق المربع" : `${currentActorName} يرسم...`}
        </p>

        <div className="loki-wood-board-frame flex justify-center rounded-[28px] p-3">
          <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[340px] select-none">
            {state.boxes.map((row, r) =>
              row.map((owner, c) =>
                owner >= 0 ? (
                  <rect
                    key={`box-${r}-${c}`}
                    x={pad + c * cell + 5}
                    y={pad + r * cell + 5}
                    width={cell - 10}
                    height={cell - 10}
                    rx={10}
                    fill={SLOT_COLORS[owner % SLOT_COLORS.length].fill}
                  />
                ) : null
              )
            )}

            {state.h.map((row, r) =>
              row.map((owner, c) => {
                const x1 = pad + c * cell;
                const y1 = pad + r * cell;
                const palette = owner >= 0 ? SLOT_COLORS[owner % SLOT_COLORS.length] : null;
                return (
                  <g
                    key={`h-${r}-${c}`}
                    onClick={() =>
                      !finished && isMyTurn && owner < 0 && playMove({ kind: "h", r, c }, mySlot)
                    }
                    className={!finished && isMyTurn && owner < 0 ? "cursor-pointer" : ""}
                  >
                    <line x1={x1} y1={y1} x2={x1 + cell} y2={y1} stroke="transparent" strokeWidth={22} />
                    <line
                      x1={x1 + 6}
                      y1={y1}
                      x2={x1 + cell - 6}
                      y2={y1}
                      stroke={palette ? palette.line : "#5e3d24"}
                      strokeWidth={palette ? 7 : 5}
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
                const palette = owner >= 0 ? SLOT_COLORS[owner % SLOT_COLORS.length] : null;
                return (
                  <g
                    key={`v-${r}-${c}`}
                    onClick={() =>
                      !finished && isMyTurn && owner < 0 && playMove({ kind: "v", r, c }, mySlot)
                    }
                    className={!finished && isMyTurn && owner < 0 ? "cursor-pointer" : ""}
                  >
                    <line x1={x1} y1={y1} x2={x1} y2={y1 + cell} stroke="transparent" strokeWidth={22} />
                    <line
                      x1={x1}
                      y1={y1 + 6}
                      x2={x1}
                      y2={y1 + cell - 6}
                      stroke={palette ? palette.line : "#5e3d24"}
                      strokeWidth={palette ? 7 : 5}
                      strokeLinecap="round"
                    />
                  </g>
                );
              })
            )}

            {Array.from({ length: state.rows + 1 }).map((_, r) =>
              Array.from({ length: state.cols + 1 }).map((_, c) => (
                <circle key={`dot-${r}-${c}`} cx={pad + c * cell} cy={pad + r * cell} r={5.5} fill="#f5e6d3" />
              ))
            )}
          </svg>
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
          setFinished(true);
          if (isOnline) online.forfeit();
        }}
      />

      {finished && (
        <GameEndScreen
          hasLiveShrunkBoard
          outcome={outcome}
          reason={
            oppSurrendered
              ? `استسلم ${oppName}!`
              : surrendered
                ? "اخترت الاستسلام"
                : outcome === "win"
                  ? "أغلقت أكبر عدد من المربعات"
                  : outcome === "draw"
                    ? `تساويت مع ${oppName}`
                    : `تفوق ${oppName} بعدد المربعات`
          }
          scoreText={`${myScore} - ${oppScore}`}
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

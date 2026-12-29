export type PieceColor = "w" | "b";
export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";

export interface ChessPiece {
  color: PieceColor;
  type: PieceType;
}

export type Board = (ChessPiece | null)[][];

export interface Square {
  r: number;
  c: number;
}

export interface ChessMove {
  from: Square;
  to: Square;
  promotion?: PieceType;
  isCastle?: "k" | "q";
  isEnPassant?: boolean;
  captured?: PieceType;
}

export interface CastlingRights {
  wk: boolean;
  wq: boolean;
  bk: boolean;
  bq: boolean;
}

export interface ChessState {
  board: Board;
  turn: PieceColor;
  castling: CastlingRights;
  enPassant: Square | null;
  halfMoveClock: number;
  lastMove: { from: Square; to: Square } | null;
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
}

export const PIECE_VALUE: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const AI_VALUE: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (r=0 is rank 8)
const PST_PAWN = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 25, 25, 10, 5, 5],
  [0, 0, 0, 20, 20, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -20, -20, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const PST_KNIGHT = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const PST_BISHOP = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 10, 10, 5, 0, -10],
  [-10, 5, 5, 10, 10, 5, 5, -10],
  [-10, 0, 10, 10, 10, 10, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 5, 0, 0, 0, 0, 5, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const PST_KING = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

export function createInitialChessState(): ChessState {
  const back: PieceType[] = ["r", "n", "b", "q", "k", "b", "n", "r"];
  const board: Board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: "b", type: back[c] };
    board[1][c] = { color: "b", type: "p" };
    board[6][c] = { color: "w", type: "p" };
    board[7][c] = { color: "w", type: back[c] };
  }
  return {
    board,
    turn: "w",
    castling: { wk: true, wq: true, bk: true, bq: true },
    enPassant: null,
    halfMoveClock: 0,
    lastMove: null,
    capturedByWhite: [],
    capturedByBlack: [],
  };
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function cloneBoard(board: Board): Board {
  return board.map((row) => row.map((p) => (p ? { ...p } : null)));
}

export function findKing(board: Board, color: PieceColor): Square | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === "k") return { r, c };
    }
  }
  return null;
}

export function isSquareAttacked(
  board: Board,
  target: Square,
  byColor: PieceColor
): boolean {
  const { r, c } = target;
  // Pawns
  const pawnDir = byColor === "w" ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = r + pawnDir;
    const pc = c + dc;
    if (inBounds(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.color === byColor && p.type === "p") return true;
    }
  }
  // Knights
  const knightSteps = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightSteps) {
    const nr = r + dr;
    const nc = c + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === byColor && p.type === "n") return true;
    }
  }
  // King
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p && p.color === byColor && p.type === "k") return true;
      }
    }
  }
  // Rooks / Queens
  for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === "r" || p.type === "q")) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  // Bishops / Queens
  for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.color === byColor && (p.type === "b" || p.type === "q")) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  return false;
}

export function isInCheck(board: Board, color: PieceColor): boolean {
  const king = findKing(board, color);
  if (!king) return false;
  return isSquareAttacked(board, king, color === "w" ? "b" : "w");
}

function generatePseudoMoves(state: ChessState, color: PieceColor): ChessMove[] {
  const { board, castling, enPassant } = state;
  const moves: ChessMove[] = [];
  const opp: PieceColor = color === "w" ? "b" : "w";

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== color) continue;
      const from = { r, c };

      if (p.type === "p") {
        const dir = color === "w" ? -1 : 1;
        const startRow = color === "w" ? 6 : 1;
        const promoRow = color === "w" ? 0 : 7;

        const r1 = r + dir;
        if (inBounds(r1, c) && !board[r1][c]) {
          if (r1 === promoRow) {
            moves.push({ from, to: { r: r1, c }, promotion: "q" });
          } else {
            moves.push({ from, to: { r: r1, c } });
            const r2 = r + dir * 2;
            if (r === startRow && inBounds(r2, c) && !board[r2][c]) {
              moves.push({ from, to: { r: r2, c } });
            }
          }
        }
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (!inBounds(r1, nc)) continue;
          const target = board[r1][nc];
          if (target && target.color === opp) {
            if (r1 === promoRow) {
              moves.push({ from, to: { r: r1, c: nc }, promotion: "q", captured: target.type });
            } else {
              moves.push({ from, to: { r: r1, c: nc }, captured: target.type });
            }
          } else if (enPassant && enPassant.r === r1 && enPassant.c === nc) {
            moves.push({ from, to: { r: r1, c: nc }, isEnPassant: true, captured: "p" });
          }
        }
      } else if (p.type === "n") {
        for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          const target = board[nr][nc];
          if (!target || target.color === opp) {
            moves.push({ from, to: { r: nr, c: nc }, captured: target?.type });
          }
        }
      } else if (p.type === "b" || p.type === "r" || p.type === "q") {
        const dirs: number[][] = [];
        if (p.type === "b" || p.type === "q") dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
        if (p.type === "r" || p.type === "q") dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);
        for (const [dr, dc] of dirs) {
          let nr = r + dr;
          let nc = c + dc;
          while (inBounds(nr, nc)) {
            const target = board[nr][nc];
            if (!target) {
              moves.push({ from, to: { r: nr, c: nc } });
            } else {
              if (target.color === opp) {
                moves.push({ from, to: { r: nr, c: nc }, captured: target.type });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (p.type === "k") {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (!dr && !dc) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            const target = board[nr][nc];
            if (!target || target.color === opp) {
              moves.push({ from, to: { r: nr, c: nc }, captured: target?.type });
            }
          }
        }
        // Castling
        const homeRow = color === "w" ? 7 : 0;
        if (r === homeRow && c === 4 && !isSquareAttacked(board, from, opp)) {
          const canK = color === "w" ? castling.wk : castling.bk;
          const canQ = color === "w" ? castling.wq : castling.bq;
          if (
            canK &&
            !board[homeRow][5] &&
            !board[homeRow][6] &&
            board[homeRow][7]?.type === "r" &&
            !isSquareAttacked(board, { r: homeRow, c: 5 }, opp) &&
            !isSquareAttacked(board, { r: homeRow, c: 6 }, opp)
          ) {
            moves.push({ from, to: { r: homeRow, c: 6 }, isCastle: "k" });
          }
          if (
            canQ &&
            !board[homeRow][1] &&
            !board[homeRow][2] &&
            !board[homeRow][3] &&
            board[homeRow][0]?.type === "r" &&
            !isSquareAttacked(board, { r: homeRow, c: 3 }, opp) &&
            !isSquareAttacked(board, { r: homeRow, c: 2 }, opp)
          ) {
            moves.push({ from, to: { r: homeRow, c: 2 }, isCastle: "q" });
          }
        }
      }
    }
  }
  return moves;
}

export function applyChessMove(state: ChessState, move: ChessMove): ChessState {
  const board = cloneBoard(state.board);
  const piece = board[move.from.r][move.from.c];
  if (!piece) return state;

  const castling: CastlingRights = { ...state.castling };
  const capturedByWhite = [...state.capturedByWhite];
  const capturedByBlack = [...state.capturedByBlack];
  let enPassant: Square | null = null;
  let capturedType: PieceType | undefined = board[move.to.r][move.to.c]?.type;

  board[move.from.r][move.from.c] = null;

  if (move.isEnPassant) {
    const capRow = piece.color === "w" ? move.to.r + 1 : move.to.r - 1;
    capturedType = board[capRow][move.to.c]?.type || "p";
    board[capRow][move.to.c] = null;
  }

  if (capturedType) {
    if (piece.color === "w") capturedByWhite.push(capturedType);
    else capturedByBlack.push(capturedType);
  }

  board[move.to.r][move.to.c] = move.promotion
    ? { color: piece.color, type: move.promotion }
    : piece;

  if (move.isCastle === "k") {
    const row = piece.color === "w" ? 7 : 0;
    board[row][5] = board[row][7];
    board[row][7] = null;
  } else if (move.isCastle === "q") {
    const row = piece.color === "w" ? 7 : 0;
    board[row][3] = board[row][0];
    board[row][0] = null;
  }

  // Track double pawn push for en passant
  if (piece.type === "p" && Math.abs(move.to.r - move.from.r) === 2) {
    enPassant = { r: (move.from.r + move.to.r) / 2, c: move.from.c };
  }

  // Update castling rights
  if (piece.type === "k") {
    if (piece.color === "w") { castling.wk = false; castling.wq = false; }
    else { castling.bk = false; castling.bq = false; }
  }
  if ((move.from.r === 7 && move.from.c === 0) || (move.to.r === 7 && move.to.c === 0)) castling.wq = false;
  if ((move.from.r === 7 && move.from.c === 7) || (move.to.r === 7 && move.to.c === 7)) castling.wk = false;
  if ((move.from.r === 0 && move.from.c === 0) || (move.to.r === 0 && move.to.c === 0)) castling.bq = false;
  if ((move.from.r === 0 && move.from.c === 7) || (move.to.r === 0 && move.to.c === 7)) castling.bk = false;

  return {
    board,
    turn: state.turn === "w" ? "b" : "w",
    castling,
    enPassant,
    halfMoveClock: piece.type === "p" || capturedType ? 0 : state.halfMoveClock + 1,
    lastMove: { from: move.from, to: move.to },
    capturedByWhite,
    capturedByBlack,
  };
}

export function getLegalMoves(state: ChessState, color: PieceColor = state.turn): ChessMove[] {
  return generatePseudoMoves(state, color).filter((mv) => {
    const next = applyChessMove(state, mv);
    return !isInCheck(next.board, color);
  });
}

export function getGameStatus(
  state: ChessState
): "playing" | "checkmate" | "stalemate" | "draw" {
  const legal = getLegalMoves(state, state.turn);
  if (legal.length === 0) {
    return isInCheck(state.board, state.turn) ? "checkmate" : "stalemate";
  }
  if (state.halfMoveClock >= 100) return "draw";
  // Insufficient material (K vs K, K+N/B vs K)
  const pieces: ChessPiece[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (p && p.type !== "k") pieces.push(p);
    }
  }
  if (pieces.length === 0) return "draw";
  if (pieces.length === 1 && (pieces[0].type === "n" || pieces[0].type === "b")) return "draw";
  return "playing";
}

function evaluate(state: ChessState): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p) continue;
      let val = AI_VALUE[p.type];
      const pr = p.color === "w" ? r : 7 - r;
      if (p.type === "p") val += PST_PAWN[pr][c];
      else if (p.type === "n") val += PST_KNIGHT[pr][c];
      else if (p.type === "b") val += PST_BISHOP[pr][c];
      else if (p.type === "k") val += PST_KING[pr][c];
      score += p.color === "w" ? val : -val;
    }
  }
  return score;
}

function minimax(
  state: ChessState,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean
): number {
  const legal = getLegalMoves(state, state.turn);
  if (legal.length === 0) {
    if (isInCheck(state.board, state.turn)) {
      return state.turn === "w" ? -100000 - depth : 100000 + depth;
    }
    return 0;
  }
  if (depth === 0) return evaluate(state);

  // Move ordering: captures first for stronger pruning
  legal.sort((a, b) => (b.captured ? AI_VALUE[b.captured] : 0) - (a.captured ? AI_VALUE[a.captured] : 0));

  if (maximizing) {
    let maxEval = -Infinity;
    for (const mv of legal) {
      const ev = minimax(applyChessMove(state, mv), depth - 1, alpha, beta, false);
      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const mv of legal) {
      const ev = minimax(applyChessMove(state, mv), depth - 1, alpha, beta, true);
      if (ev < minEval) minEval = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

export function pickBotChessMove(
  state: ChessState,
  difficulty: "سهل" | "متوسط" | "صعب"
): ChessMove | null {
  const legal = getLegalMoves(state, state.turn);
  if (!legal.length) return null;

  const maximizing = state.turn === "w";

  // Hard ("صعب"): matches the previous Medium strength (depth 1 lookahead, small noise).
  if (difficulty === "صعب") {
    const scored = legal.map((mv) => {
      const next = applyChessMove(state, mv);
      const sc = minimax(next, 1, -Infinity, Infinity, !maximizing);
      return { move: mv, score: sc + (Math.random() - 0.5) * 28 };
    });
    scored.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));
    return scored[0].move;
  }

  // Medium ("متوسط"): easier than before — greedy 1-ply with moderate noise,
  // picks mostly from the top 3 moves so it feels fair and fun.
  if (difficulty === "متوسط") {
    const scored = legal.map((mv) => {
      const next = applyChessMove(state, mv);
      const sc = evaluate(next);
      return { move: mv, score: sc + (Math.random() - 0.5) * 115 };
    });
    scored.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));
    const pool = scored.slice(0, Math.min(3, scored.length));
    const roll = Math.random();
    if (roll < 0.62 || pool.length === 1) return pool[0].move;
    if (roll < 0.88 || pool.length === 2) return pool[1].move;
    return pool[2].move;
  }

  // Easy ("سهل"): easy to win without feeling completely mindless.
  // Evaluates immediate position with wide noise and occasionally overlooks captures.
  const scored = legal.map((mv) => {
    const next = applyChessMove(state, mv);
    const sc = evaluate(next);
    return { move: mv, score: sc + (Math.random() - 0.5) * 280 };
  });
  scored.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));
  const easyPoolSize = Math.min(scored.length, Math.max(3, Math.ceil(scored.length * 0.45)));
  return scored[Math.floor(Math.random() * easyPoolSize)].move;
}

export function getMaterialDiff(state: ChessState): { whiteAdv: number; blackAdv: number } {
  const wSum = state.capturedByWhite.reduce((s, p) => s + PIECE_VALUE[p], 0);
  const bSum = state.capturedByBlack.reduce((s, p) => s + PIECE_VALUE[p], 0);
  return {
    whiteAdv: wSum > bSum ? wSum - bSum : 0,
    blackAdv: bSum > wSum ? bSum - wSum : 0,
  };
}

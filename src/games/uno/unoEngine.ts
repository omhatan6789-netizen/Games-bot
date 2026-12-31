export type UnoColor = "red" | "yellow" | "green" | "blue";
export type UnoValue =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "skip"
  | "reverse"
  | "draw2"
  | "wild"
  | "wild4";

export interface UnoCardData {
  id: number;
  color: UnoColor | "wild";
  value: UnoValue;
  /** Remembered color when a wild / wild4 card has been played onto the discard pile. */
  chosenColor?: UnoColor;
}

export interface UnoState {
  playerCount: number;
  isTeams: boolean; // true when 4 players (0 & 2 vs 1 & 3)
  deck: UnoCardData[];
  discard: UnoCardData[];
  hands: UnoCardData[][];
  activeColor: UnoColor;
  turn: number;
  direction: 1 | -1;
  pendingDraw: number;
  /** If current player drew 1 card and it's playable, store its card id so they can play or pass. */
  drawnPlayableCardId: number | null;
  winnerSeat: number | null;
  winnerTeam: 0 | 1 | null;
  lastActionText: string;
  lastPlayedBy?: number | null;
  skippedSeat?: number | null;
  lastDrawSeat?: number | null;
  lastDrawCount?: number;
  actionSeq?: number;
}

export const UNO_COLORS: UnoColor[] = ["red", "blue", "green", "yellow"];

export const UNO_COLOR_META: Record<
  UnoColor,
  { nameAr: string; hex: string; inner: string; border: string; glow: string }
> = {
  red: {
    nameAr: "أحمر",
    hex: "#FF1F38",
    inner: "#AC0616",
    border: "#FF5C6E",
    glow: "rgba(255,31,56,0.5)",
  },
  blue: {
    nameAr: "أزرق",
    hex: "#176BFF",
    inner: "#0B3EA2",
    border: "#5E9CFF",
    glow: "rgba(23,107,255,0.5)",
  },
  green: {
    nameAr: "أخضر",
    hex: "#2AC72B",
    inner: "#0A6C14",
    border: "#68E269",
    glow: "rgba(42,199,43,0.48)",
  },
  yellow: {
    nameAr: "أصفر",
    hex: "#FFCE14",
    inner: "#E09700",
    border: "#FFE05E",
    glow: "rgba(255,206,20,0.52)",
  },
};

const COLOR_SORT_ORDER: Record<UnoColor | "wild", number> = {
  red: 0,
  blue: 1,
  green: 2,
  yellow: 3,
  wild: 4,
};

const VALUE_SORT_ORDER: Record<UnoValue, number> = {
  "0": 0,
  "1": 1,
  "2": 2,
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
  skip: 10,
  reverse: 11,
  draw2: 12,
  wild: 13,
  wild4: 14,
};

export function sortUnoHand(hand: UnoCardData[]): UnoCardData[] {
  return hand.slice().sort((a, b) => {
    const ca = COLOR_SORT_ORDER[a.color];
    const cb = COLOR_SORT_ORDER[b.color];
    if (ca !== cb) return ca - cb;
    const va = VALUE_SORT_ORDER[a.value];
    const vb = VALUE_SORT_ORDER[b.value];
    if (va !== vb) return va - vb;
    return a.id - b.id;
  });
}

/** Deterministic PRNG (Mulberry32) so online peers share the exact same shuffle & deals. */
function createRng(seed: number): () => number {
  let a = (seed >>> 0) || 1337;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildStandardDeck(): UnoCardData[] {
  const cards: UnoCardData[] = [];
  let id = 1;
  for (const color of UNO_COLORS) {
    cards.push({ id: id++, color, value: "0" });
    for (const num of ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as UnoValue[]) {
      cards.push({ id: id++, color, value: num });
      cards.push({ id: id++, color, value: num });
    }
    for (const action of ["skip", "reverse", "draw2"] as UnoValue[]) {
      cards.push({ id: id++, color, value: action });
      cards.push({ id: id++, color, value: action });
    }
  }
  for (let i = 0; i < 4; i += 1) {
    cards.push({ id: id++, color: "wild", value: "wild" });
    cards.push({ id: id++, color: "wild", value: "wild4" });
  }
  return cards;
}

export function createUnoInitialState(
  playerCount: number,
  seed: number,
  starterSeat = 0
): UnoState {
  const count = Math.max(2, Math.min(4, Math.floor(playerCount)));
  const rng = createRng(seed);
  const deck = shuffleWithRng(buildStandardDeck(), rng);

  const hands: UnoCardData[][] = Array.from({ length: count }, () => []);
  for (let r = 0; r < 7; r += 1) {
    for (let p = 0; p < count; p += 1) {
      const card = deck.pop();
      if (card) hands[p].push(card);
    }
  }

  // Pick a clean number card as the opening discard card.
  let openingIndex = deck.length - 1;
  while (
    openingIndex > 0 &&
    (deck[openingIndex].color === "wild" ||
      deck[openingIndex].value === "skip" ||
      deck[openingIndex].value === "reverse" ||
      deck[openingIndex].value === "draw2")
  ) {
    openingIndex -= 1;
  }
  const [opening] = deck.splice(openingIndex, 1);
  const discard = [opening];
  const activeColor: UnoColor =
    opening.color === "wild" ? "red" : opening.color;

  return {
    playerCount: count,
    isTeams: count === 4,
    deck,
    discard,
    hands,
    activeColor,
    turn: Math.max(0, Math.min(count - 1, starterSeat)),
    direction: 1,
    pendingDraw: 0,
    drawnPlayableCardId: null,
    winnerSeat: null,
    winnerTeam: null,
    lastActionText: "",
    lastPlayedBy: null,
    skippedSeat: null,
    lastDrawSeat: null,
    lastDrawCount: 0,
    actionSeq: 0,
  };
}

export function topDiscardCard(state: UnoState): UnoCardData {
  return state.discard[state.discard.length - 1];
}

export function isCardPlayable(card: UnoCardData, state: UnoState): boolean {
  if (state.winnerSeat !== null) return false;
  if (state.drawnPlayableCardId !== null && card.id !== state.drawnPlayableCardId) {
    return false;
  }
  const top = topDiscardCard(state);
  if (state.pendingDraw > 0) {
    if (top.value === "draw2") return card.value === "draw2" || card.value === "wild4";
    if (top.value === "wild4") return card.value === "wild4";
    return false;
  }
  if (card.color === "wild") return true;
  if (card.color === state.activeColor) return true;
  if (card.value === top.value) return true;
  return false;
}

export function getNextSeat(seat: number, direction: 1 | -1, count: number): number {
  return (seat + direction + count) % count;
}

function drawFromDeck(
  deck: UnoCardData[],
  discard: UnoCardData[],
  amount: number,
  seedHint: number
): { drawn: UnoCardData[]; deck: UnoCardData[]; discard: UnoCardData[] } {
  let d = deck.slice();
  let disc = discard.slice();
  const drawn: UnoCardData[] = [];

  for (let i = 0; i < amount; i += 1) {
    if (d.length === 0) {
      if (disc.length <= 1) break;
      const top = disc[disc.length - 1];
      const recycled = disc.slice(0, disc.length - 1);
      d = shuffleWithRng(recycled, createRng(seedHint + disc.length * 31 + i));
      disc = [top];
    }
    const card = d.pop();
    if (card) drawn.push(card);
  }
  return { drawn, deck: d, discard: disc };
}

export function applyPlayCard(
  state: UnoState,
  seat: number,
  cardId: number,
  chosenColor?: UnoColor,
  seatName?: string
): UnoState {
  if (state.winnerSeat !== null || seat !== state.turn) return state;
  const hand = state.hands[seat];
  const cardIdx = hand.findIndex((c) => c.id === cardId);
  if (cardIdx === -1) return state;
  const card = hand[cardIdx];
  if (!isCardPlayable(card, state)) return state;

  const nextHands = state.hands.map((h, i) =>
    i === seat ? h.filter((c) => c.id !== cardId) : h.slice()
  );
  const playedCard: UnoCardData =
    card.color === "wild"
      ? { ...card, chosenColor: chosenColor && UNO_COLORS.includes(chosenColor) ? chosenColor : state.activeColor }
      : card;
  const nextDiscard = [...state.discard, playedCard];
  let nextDirection = state.direction;
  let nextPendingDraw = state.pendingDraw;
  let nextColor: UnoColor =
    playedCard.color === "wild" ? playedCard.chosenColor || state.activeColor : playedCard.color;

  let step = 1;
  let actionText = "";
  let skippedSeat: number | null = null;
  const label = seatName || "";

  if (card.value === "reverse") {
    nextDirection = (state.direction * -1) as 1 | -1;
    if (state.playerCount === 2) {
      step = 2; // In 2-player UNO, reverse skips opponent.
      skippedSeat = getNextSeat(seat, nextDirection, state.playerCount);
    }
    actionText = `${label ? `${label}: ` : ""}عكس الاتجاه`;
  } else if (card.value === "skip") {
    step = 2;
    skippedSeat = getNextSeat(seat, nextDirection, state.playerCount);
    actionText = `${label ? `${label}: ` : ""}تخطي`;
  } else if (card.value === "draw2") {
    nextPendingDraw = state.pendingDraw + 2;
    actionText = `${label ? `${label}: ` : ""}+${nextPendingDraw}`;
  } else if (card.value === "wild4") {
    nextPendingDraw = state.pendingDraw + 4;
    actionText = `${label ? `${label}: ` : ""}+${nextPendingDraw} (${UNO_COLOR_META[nextColor].nameAr})`;
  } else if (card.value === "wild") {
    actionText = `${label ? `${label}: ` : ""}${UNO_COLOR_META[nextColor].nameAr}`;
  }

  let winnerSeat: number | null = null;
  let winnerTeam: 0 | 1 | null = null;
  if (nextHands[seat].length === 0) {
    winnerSeat = seat;
    if (state.isTeams) {
      winnerTeam = (seat % 2 === 0 ? 0 : 1) as 0 | 1;
    }
  }

  let nextTurn = seat;
  if (winnerSeat === null) {
    for (let s = 0; s < step; s += 1) {
      nextTurn = getNextSeat(nextTurn, nextDirection, state.playerCount);
    }
  }

  return {
    ...state,
    hands: nextHands,
    discard: nextDiscard,
    activeColor: nextColor,
    direction: nextDirection,
    pendingDraw: nextPendingDraw,
    drawnPlayableCardId: null,
    turn: nextTurn,
    winnerSeat,
    winnerTeam,
    lastActionText: actionText,
    lastPlayedBy: seat,
    skippedSeat,
    lastDrawSeat: null,
    lastDrawCount: 0,
    actionSeq: (state.actionSeq || 0) + 1,
  };
}

export function applyDrawAction(
  state: UnoState,
  seat: number,
  seedHint = 101
): UnoState {
  if (state.winnerSeat !== null || seat !== state.turn) return state;

  // If player already drew a playable card this turn, drawing again acts as passing.
  if (state.drawnPlayableCardId !== null) {
    return applyPassAfterDraw(state, seat);
  }

  const drawCount = state.pendingDraw > 0 ? state.pendingDraw : 1;
  const { drawn, deck, discard } = drawFromDeck(
    state.deck,
    state.discard,
    drawCount,
    seedHint
  );
  const nextHands = state.hands.map((h, i) => (i === seat ? [...h, ...drawn] : h.slice()));

  // If forced penalty draw (+2/+4 stack), turn automatically advances.
  if (state.pendingDraw > 0) {
    return {
      ...state,
      deck,
      discard,
      hands: nextHands,
      pendingDraw: 0,
      drawnPlayableCardId: null,
      turn: getNextSeat(seat, state.direction, state.playerCount),
      lastActionText: `سحب ${drawn.length} كروت`,
      lastPlayedBy: null,
      skippedSeat: null,
      lastDrawSeat: seat,
      lastDrawCount: drawn.length,
      actionSeq: (state.actionSeq || 0) + 1,
    };
  }

  // Normal single draw: if the drawn card is playable, let the player choose to play it or pass.
  const single = drawn[0];
  const tempState: UnoState = {
    ...state,
    deck,
    discard,
    hands: nextHands,
    pendingDraw: 0,
    drawnPlayableCardId: null,
  };
  if (single && isCardPlayable(single, tempState)) {
    return {
      ...tempState,
      drawnPlayableCardId: single.id,
      lastActionText: "سحب كرتاً قابلاً للعب",
      lastPlayedBy: null,
      skippedSeat: null,
      lastDrawSeat: seat,
      lastDrawCount: 1,
      actionSeq: (state.actionSeq || 0) + 1,
    };
  }

  return {
    ...tempState,
    drawnPlayableCardId: null,
    turn: getNextSeat(seat, state.direction, state.playerCount),
    lastActionText: "سحب كرتاً",
    lastPlayedBy: null,
    skippedSeat: null,
    lastDrawSeat: seat,
    lastDrawCount: drawn.length,
    actionSeq: (state.actionSeq || 0) + 1,
  };
}

export function applyPassAfterDraw(state: UnoState, seat: number): UnoState {
  if (state.winnerSeat !== null || seat !== state.turn) return state;
  return {
    ...state,
    drawnPlayableCardId: null,
    turn: getNextSeat(seat, state.direction, state.playerCount),
    lastActionText: "تخطى الدور",
    lastPlayedBy: null,
    skippedSeat: null,
    lastDrawSeat: null,
    lastDrawCount: 0,
    actionSeq: (state.actionSeq || 0) + 1,
  };
}

/** Pick best color in hand for Wild / +4 cards. */
export function pickBestColorForHand(hand: UnoCardData[]): UnoColor {
  const counts: Record<UnoColor, number> = { red: 0, yellow: 0, green: 0, blue: 0 };
  for (const c of hand) {
    if (c.color !== "wild") counts[c.color] += 1;
  }
  let best: UnoColor = "red";
  for (const col of UNO_COLORS) {
    if (counts[col] > counts[best]) best = col;
  }
  return best;
}

/** Difficulty-aware Bot move picker. */
export function chooseBotUnoMove(
  state: UnoState,
  seat: number,
  difficulty: "سهل" | "متوسط" | "صعب"
): { type: "play"; cardId: number; chosenColor?: UnoColor } | { type: "draw" } | { type: "pass" } {
  const hand = state.hands[seat] || [];
  const playable = hand.filter((c) => isCardPlayable(c, state));

  if (playable.length === 0) {
    return state.drawnPlayableCardId !== null ? { type: "pass" } : { type: "draw" };
  }

  if (difficulty === "سهل") {
    const pick = playable[Math.floor(Math.random() * playable.length)];
    return {
      type: "play",
      cardId: pick.id,
      chosenColor:
        pick.color === "wild"
          ? UNO_COLORS[Math.floor(Math.random() * UNO_COLORS.length)]
          : undefined,
    };
  }

  // Score cards strategically: save Wilds slightly unless needed, prioritize action cards when opponent has few cards.
  const scored = playable.map((card) => {
    let score = 10;
    if (card.value === "draw2") score += difficulty === "صعب" ? 28 : 18;
    if (card.value === "skip" || card.value === "reverse") {
      score += difficulty === "صعب" ? 22 : 14;
    }
    if (card.value === "wild4") score += hand.length <= 3 ? 40 : 12;
    if (card.value === "wild") score += hand.length <= 3 ? 30 : 4;
    if (card.color !== "wild") {
      // Favor colors we hold the most of.
      const sameColorCount = hand.filter((c) => c.color === card.color).length;
      score += sameColorCount * (difficulty === "صعب" ? 6 : 3);
    }
    return { card, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const chosen =
    difficulty === "متوسط" && scored.length > 1 && Math.random() < 0.35
      ? scored[1].card
      : scored[0].card;

  return {
    type: "play",
    cardId: chosen.id,
    chosenColor: chosen.color === "wild" ? pickBestColorForHand(hand) : undefined,
  };
}

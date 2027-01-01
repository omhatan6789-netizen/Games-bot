export type DifficultyLevel = "سهل" | "متوسط" | "صعب";
export type StackMode = "bot" | "local" | "online";
export type LaneTheme = "blue" | "red";

export const LANE_W = 240;
export const BLOCK_H = 26;
export const INITIAL_BLOCK_W = 148;
export const BASE_SPEED = 172;
export const SPEED_INCREMENT = 3.2;
export const MAX_SPEED = 335;
export const GRAVITY = 1050;

export interface TowerBlock {
  x: number;
  width: number;
  level: number;
  perfect: boolean;
  flashTimer: number;
}

export interface FallingPiece {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  angle: number;
  angVel: number;
  level: number;
  alpha: number;
}

export interface FloatingBadge {
  text: string;
  kind: "perfect" | "fell";
  x: number;
  y: number;
  age: number;
  duration: number;
}

export interface LaneRuntime {
  id: string;
  name: string;
  theme: LaneTheme;
  blocks: TowerBlock[];
  activeX: number;
  activeWidth: number;
  activeDir: 1 | -1;
  speed: number;
  score: number;
  perfectStreak: number;
  maxPerfectStreak: number;
  perfectCount: number;
  fallen: boolean;
  withdrawn: boolean;
  fallingPieces: FallingPiece[];
  badges: FloatingBadge[];
  cameraY: number;
  hasTappedOnce: boolean;
}

export interface DropOutcome {
  kind: "perfect" | "slice" | "miss";
  score: number;
  streak: number;
  level: number;
  placedX: number;
  placedWidth: number;
  delta: number;
}

export interface StackMatchResult {
  winnerId: string | null;
  winnerName: string;
  winnerTheme: LaneTheme | "draw";
  winnerIsBot: boolean;
  isDraw: boolean;
  playerScore: number;
  opponentScore: number;
  playerName: string;
  opponentName: string;
  playerMaxStreak: number;
  opponentMaxStreak: number;
  withdrawnName?: string;
}

export interface OnlineLaneDropPayload {
  level: number;
  kind: "perfect" | "slice" | "miss";
  placedX: number;
  placedWidth: number;
  score: number;
  streak: number;
  maxStreak: number;
  fallen: boolean;
  activeX: number;
  activeWidth: number;
  activeDir: 1 | -1;
  speed: number;
}

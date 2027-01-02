import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Flag, Volume2, VolumeX } from "lucide-react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useGameReward } from "../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../miniapp/PlayerAvatar";
import { PlayerBannerBg } from "../../miniapp/PlayerBannerBg";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";
import { ShipArtwork, type ShipKind } from "./ShipArtwork";

type Difficulty = "سهل" | "متوسط" | "صعب";
type Phase = "setup" | "battle" | "finished";
type CellShot = 0 | 1 | 2 | 3; // 0 unknown, 1 miss, 2 hit, 3 sunk

interface ShipDef {
  id: string;
  kind: ShipKind;
  /** Length along primary axis */
  len: number;
  /** Thickness perpendicular to primary axis (carrier = 2, others = 1) */
  thick: number;
}

interface PlacedShip {
  id: string;
  kind: ShipKind;
  len: number;
  thick: number;
  r: number; // top-left row
  c: number; // top-left col
  horizontal: boolean;
}

const SIZE = 10;
const TURN_SECONDS = 25;

// Exact 6-ship fleet matching the user's numbered image (total = 26 hits on a 10x10 ocean):
// carrier (5x2 = 10), battleship (5x1 = 5), cruiser (4x1 = 4), destroyer (3x1 = 3), 2 gunboats (2x1 = 2 each)
const FLEET_DEFS: ShipDef[] = [
  { id: "carrier", kind: "carrier", len: 5, thick: 2 },
  { id: "battleship", kind: "battleship", len: 5, thick: 1 },
  { id: "cruiser", kind: "cruiser", len: 4, thick: 1 },
  { id: "destroyer", kind: "destroyer", len: 3, thick: 1 },
  { id: "boat1", kind: "boat", len: 2, thick: 1 },
  { id: "boat2", kind: "boat", len: 2, thick: 1 },
];

function shipDims(s: { len: number; thick: number; horizontal: boolean }): { rows: number; cols: number } {
  return s.horizontal ? { rows: s.thick, cols: s.len } : { rows: s.len, cols: s.thick };
}

function getShipCells(s: PlacedShip): Array<[number, number]> {
  const { rows, cols } = shipDims(s);
  const cells: Array<[number, number]> = [];
  for (let dr = 0; dr < rows; dr++) {
    for (let dc = 0; dc < cols; dc++) {
      cells.push([s.r + dr, s.c + dc]);
    }
  }
  return cells;
}

function emptyShotGrid(): CellShot[][] {
  return Array.from({ length: SIZE }, () => Array<CellShot>(SIZE).fill(0));
}

function keyOf(r: number, c: number): string {
  return `${r},${c}`;
}

function canPlaceRect(
  ships: PlacedShip[],
  ignoreId: string,
  r: number,
  c: number,
  len: number,
  thick: number,
  horizontal: boolean
): boolean {
  const { rows, cols } = shipDims({ len, thick, horizontal });
  if (r < 0 || c < 0 || r + rows > SIZE || c + cols > SIZE) return false;
  const occupied = new Set<string>();
  for (const s of ships) {
    if (s.id === ignoreId) continue;
    for (const [sr, sc] of getShipCells(s)) occupied.add(keyOf(sr, sc));
  }
  for (let dr = 0; dr < rows; dr++) {
    for (let dc = 0; dc < cols; dc++) {
      if (occupied.has(keyOf(r + dr, c + dc))) return false;
    }
  }
  return true;
}

function generateRandomFleet(): PlacedShip[] {
  const placed: PlacedShip[] = [];
  for (const def of FLEET_DEFS) {
    let ok = false;
    for (let tries = 0; tries < 300 && !ok; tries++) {
      const horizontal = Math.random() < 0.5;
      const r = Math.floor(Math.random() * SIZE);
      const c = Math.floor(Math.random() * SIZE);
      if (canPlaceRect(placed, def.id, r, c, def.len, def.thick, horizontal)) {
        placed.push({ ...def, r, c, horizontal });
        ok = true;
      }
    }
    if (!ok) {
      for (let r = 0; r < SIZE && !ok; r++) {
        for (let c = 0; c < SIZE && !ok; c++) {
          for (const horizontal of [true, false]) {
            if (canPlaceRect(placed, def.id, r, c, def.len, def.thick, horizontal)) {
              placed.push({ ...def, r, c, horizontal });
              ok = true;
              break;
            }
          }
        }
      }
    }
  }
  return placed;
}

function isValidStoredFleet(val: unknown): val is PlacedShip[] {
  if (!Array.isArray(val) || val.length !== FLEET_DEFS.length) return false;
  return val.every(
    (s) =>
      s &&
      typeof s.id === "string" &&
      typeof s.kind === "string" &&
      typeof s.len === "number" &&
      typeof s.thick === "number" &&
      typeof s.r === "number" &&
      typeof s.c === "number" &&
      typeof s.horizontal === "boolean"
  );
}

function countRemainingCells(ships: PlacedShip[], shots: CellShot[][]): number {
  let rem = 0;
  for (const s of ships) {
    for (const [r, c] of getShipCells(s)) {
      if (shots[r][c] < 2) rem++;
    }
  }
  return rem;
}

function pickBotTarget(shots: CellShot[][], difficulty: Difficulty): [number, number] | null {
  const unknowns: Array<[number, number]> = [];
  const hits: Array<[number, number]> = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (shots[r][c] === 0) unknowns.push([r, c]);
      else if (shots[r][c] === 2) hits.push([r, c]);
    }
  }
  if (!unknowns.length) return null;

  if (difficulty !== "سهل" && hits.length > 0) {
    const dirs: Array<[number, number]> = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    const prioritized: Array<[number, number]> = [];
    const adjacent: Array<[number, number]> = [];
    for (const [hr, hc] of hits) {
      for (const [dr, dc] of dirs) {
        const nr = hr + dr;
        const nc = hc + dc;
        if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE || shots[nr][nc] !== 0) continue;
        const oppR = hr - dr;
        const oppC = hc - dc;
        const aligned =
          oppR >= 0 && oppR < SIZE && oppC >= 0 && oppC < SIZE && shots[oppR][oppC] === 2;
        if (aligned) prioritized.push([nr, nc]);
        else adjacent.push([nr, nc]);
      }
    }
    if (difficulty === "صعب" && prioritized.length > 0) {
      return prioritized[Math.floor(Math.random() * prioritized.length)];
    }
    if (adjacent.length > 0) {
      return adjacent[Math.floor(Math.random() * adjacent.length)];
    }
    if (prioritized.length > 0) {
      return prioritized[Math.floor(Math.random() * prioritized.length)];
    }
  }

  if (difficulty === "صعب") {
    const parity = unknowns.filter(([r, c]) => (r + c) % 2 === 0);
    if (parity.length > 0) return parity[Math.floor(Math.random() * parity.length)];
  }
  return unknowns[Math.floor(Math.random() * unknowns.length)];
}

let cachedNoiseBuffer: AudioBuffer | null = null;
function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const len = Math.floor(ctx.sampleRate * 1.4);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedNoiseBuffer = buf;
  return buf;
}

const SUNK_SFX_URL = "/assets/battleship/sunk.mp3";
let sunkAudioBuffer: AudioBuffer | null = null;
let sunkBufferLoading = false;

function preloadSunkBuffer(ctx: AudioContext | null) {
  if (!ctx || sunkAudioBuffer || sunkBufferLoading || typeof fetch === "undefined") return;
  sunkBufferLoading = true;
  fetch(SUNK_SFX_URL)
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .then((buf) => (buf ? ctx.decodeAudioData(buf) : null))
    .then((decoded) => {
      if (decoded) sunkAudioBuffer = decoded;
    })
    .catch(() => {})
    .finally(() => {
      sunkBufferLoading = false;
    });
}

function playSound(
  ctx: AudioContext | null,
  muted: boolean,
  kind: "splash" | "hit" | "sunk" | "move" | "fire"
) {
  if (muted || !ctx) return;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  if (kind === "sunk" && sunkAudioBuffer) {
    try {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = sunkAudioBuffer;
      gain.gain.setValueAtTime(0.9, ctx.currentTime);
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      return;
    } catch {}
  }
  try {
    const t = ctx.currentTime;
    const noiseBuf = getNoiseBuffer(ctx);

    if (kind === "splash") {
      // Crisp, unmistakable water plop + wet spray splash tail
      const plop = ctx.createOscillator();
      const plopGain = ctx.createGain();
      plop.type = "sine";
      plop.frequency.setValueAtTime(220, t);
      plop.frequency.exponentialRampToValueAtTime(610, t + 0.045);
      plop.frequency.exponentialRampToValueAtTime(140, t + 0.15);
      plopGain.gain.setValueAtTime(0.001, t);
      plopGain.gain.linearRampToValueAtTime(0.32, t + 0.015);
      plopGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      plop.connect(plopGain);
      plopGain.connect(ctx.destination);
      plop.start(t);
      plop.stop(t + 0.2);

      // Splash spray (bandpass noise sweeping downward)
      const spray = ctx.createBufferSource();
      spray.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.setValueAtTime(1.0, t);
      bp.frequency.setValueAtTime(1450, t + 0.015);
      bp.frequency.exponentialRampToValueAtTime(320, t + 0.45);
      const sprayGain = ctx.createGain();
      sprayGain.gain.setValueAtTime(0.001, t);
      sprayGain.gain.linearRampToValueAtTime(0.36, t + 0.03);
      sprayGain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      spray.connect(bp);
      bp.connect(sprayGain);
      sprayGain.connect(ctx.destination);
      spray.start(t + 0.01);
      spray.stop(t + 0.5);

      // Secondary soft droplet bubble
      const bubble = ctx.createOscillator();
      const bGain = ctx.createGain();
      bubble.type = "sine";
      bubble.frequency.setValueAtTime(320, t + 0.13);
      bubble.frequency.exponentialRampToValueAtTime(680, t + 0.19);
      bGain.gain.setValueAtTime(0.001, t + 0.13);
      bGain.gain.linearRampToValueAtTime(0.12, t + 0.145);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      bubble.connect(bGain);
      bGain.connect(ctx.destination);
      bubble.start(t + 0.13);
      bubble.stop(t + 0.23);
      return;
    }

    if (kind === "hit") {
      // Crisp naval shell impact + punchy explosion boom
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = "triangle";
      sub.frequency.setValueAtTime(165, t);
      sub.frequency.exponentialRampToValueAtTime(34, t + 0.28);
      subGain.gain.setValueAtTime(0.42, t);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      sub.connect(subGain);
      subGain.connect(ctx.destination);
      sub.start(t);
      sub.stop(t + 0.34);

      // Crisp metallic shell crack transient
      const crack = ctx.createBufferSource();
      crack.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.Q.setValueAtTime(0.85, t);
      hp.frequency.setValueAtTime(2200, t);
      hp.frequency.exponentialRampToValueAtTime(650, t + 0.08);
      const crackGain = ctx.createGain();
      crackGain.gain.setValueAtTime(0.32, t);
      crackGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      crack.connect(hp);
      hp.connect(crackGain);
      crackGain.connect(ctx.destination);
      crack.start(t);
      crack.stop(t + 0.1);

      // Lowpass roaring explosion tail
      const boom = ctx.createBufferSource();
      boom.buffer = noiseBuf;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1650, t);
      lp.frequency.exponentialRampToValueAtTime(140, t + 0.48);
      const boomGain = ctx.createGain();
      boomGain.gain.setValueAtTime(0.36, t);
      boomGain.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      boom.connect(lp);
      lp.connect(boomGain);
      boomGain.connect(ctx.destination);
      boom.start(t);
      boom.stop(t + 0.54);
      return;
    }

    if (kind === "sunk") {
      // Heavy double naval detonation + sinking water rush (matching video's big blasts)
      const fireBlast = (offset: number, peakFreq: number, amp: number, dur: number) => {
        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = "sine";
        sub.frequency.setValueAtTime(peakFreq, t + offset);
        sub.frequency.exponentialRampToValueAtTime(26, t + offset + dur * 0.72);
        subGain.gain.setValueAtTime(amp, t + offset);
        subGain.gain.exponentialRampToValueAtTime(0.001, t + offset + dur * 0.78);
        sub.connect(subGain);
        subGain.connect(ctx.destination);
        sub.start(t + offset);
        sub.stop(t + offset + dur * 0.8);

        const roar = ctx.createBufferSource();
        roar.buffer = noiseBuf;
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(1900, t + offset);
        lp.frequency.exponentialRampToValueAtTime(110, t + offset + dur);
        const rGain = ctx.createGain();
        rGain.gain.setValueAtTime(amp * 0.9, t + offset);
        rGain.gain.exponentialRampToValueAtTime(0.001, t + offset + dur);
        roar.connect(lp);
        lp.connect(rGain);
        rGain.connect(ctx.destination);
        roar.start(t + offset);
        roar.stop(t + offset + dur + 0.04);
      };

      fireBlast(0, 128, 0.34, 0.58);
      fireBlast(0.18, 102, 0.28, 0.72);

      // Sinking foam / bubbling water rush tail
      const rush = ctx.createBufferSource();
      rush.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.setValueAtTime(1.4, t + 0.24);
      bp.frequency.setValueAtTime(980, t + 0.24);
      bp.frequency.exponentialRampToValueAtTime(280, t + 0.95);
      const rushGain = ctx.createGain();
      rushGain.gain.setValueAtTime(0.001, t + 0.24);
      rushGain.gain.linearRampToValueAtTime(0.12, t + 0.34);
      rushGain.gain.exponentialRampToValueAtTime(0.001, t + 0.98);
      rush.connect(bp);
      bp.connect(rushGain);
      rushGain.connect(ctx.destination);
      rush.start(t + 0.24);
      rush.stop(t + 1.0);
      return;
    }

    if (kind === "fire") {
      // Muffled cannon launch thump
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(190, t);
      osc.frequency.exponentialRampToValueAtTime(62, t + 0.09);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.11);
      return;
    }

    // Move / rotate ship: crisp metallic deck latch click
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.045);
    gain.gain.setValueAtTime(0.075, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.075);
  } catch {}
}

function getFleetStorageKey(roomId: string | null, slot: number): string | null {
  if (!roomId) return null;
  return `loki_bs_v3_10x10_fleet_${roomId}_${slot}`;
}

interface DragState {
  shipId: string;
  pointerId: number;
  startX: number;
  startY: number;
  offsetR: number;
  offsetC: number;
  moved: boolean;
  previewR: number;
  previewC: number;
  valid: boolean;
}

interface SunkEnemyShip {
  id?: string;
  kind: ShipKind;
  len: number;
  thick: number;
  r: number;
  c: number;
  horizontal: boolean;
}

interface BattleshipGameProps {
  difficulty: Difficulty;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName?: string;
  botAvatar?: string | null;
  onExit: () => void;
}

/** Subtle decorative low-poly sea rocks anchored around the edges like the video */
function OceanRocks() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      {/* Subtle sunlit water caustics */}
      <div
        className="absolute -left-24 top-1/4 h-72 w-72 rounded-full opacity-22 blur-3xl"
        style={{ background: "radial-gradient(circle, #67e8f9 0%, transparent 70%)" }}
      />
      <div
        className="absolute -right-20 top-2/3 h-80 w-80 rounded-full opacity-20 blur-3xl"
        style={{ background: "radial-gradient(circle, #38bdf8 0%, transparent 70%)" }}
      />
      {/* Left rock cluster */}
      <svg viewBox="0 0 120 140" className="absolute -left-4 bottom-[14%] w-24 opacity-80 drop-shadow-xl">
        <polygon points="0,140 8,70 42,58 76,92 68,140" fill="#2c3e4d" />
        <polygon points="8,70 42,58 46,96 22,112" fill="#4f6473" />
        <polygon points="42,58 76,92 46,96" fill="#6d8290" />
        <polygon points="0,140 22,112 46,96 68,140" fill="#1e2d39" />
      </svg>
      {/* Right bottom rock cluster */}
      <svg viewBox="0 0 150 150" className="absolute -right-3 bottom-6 w-28 opacity-85 drop-shadow-xl">
        <polygon points="150,150 32,150 54,104 98,84 150,96" fill="#263744" />
        <polygon points="54,104 98,84 114,120 68,136" fill="#526776" />
        <polygon points="98,84 150,96 142,126 114,120" fill="#708594" />
        <polygon points="32,150 68,136 114,120 150,150" fill="#18242e" />
      </svg>
      {/* Top-right floating reef rock */}
      <svg viewBox="0 0 90 90" className="absolute right-0 top-[44%] w-16 opacity-65">
        <polygon points="90,82 28,68 48,26 90,18" fill="#2f4352" />
        <polygon points="48,26 90,18 76,56" fill="#607584" />
      </svg>
    </div>
  );
}

/** Bold opaque red-orange target crosshair disc rendered on hit & sunk cells (exact IMG_8393 style) */
function HitBurst({ isLast = false, fxSeq = 0 }: { isLast?: boolean; fxSeq?: number }) {
  return (
    <div className="pointer-events-none relative flex h-full w-full items-center justify-center">
      {/* Live fiery explosion shockwave on the newest hit */}
      {isLast && (
        <div
          key={`hf-${fxSeq}`}
          className="pointer-events-none absolute inset-[-22%] z-30 flex items-center justify-center"
        >
          <span
            className="bs-hit-flash h-full w-full rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(254,240,138,0.95) 0%, rgba(249,115,22,0.9) 42%, rgba(220,38,38,0.55) 72%, transparent 100%)",
            }}
          />
          {[
            { tx: "-14px", ty: "-12px" },
            { tx: "14px", ty: "-11px" },
            { tx: "-12px", ty: "13px" },
            { tx: "13px", ty: "12px" },
            { tx: "0px", ty: "-16px" },
            { tx: "0px", ty: "16px" },
          ].map((d, i) => (
            <span
              key={i}
              className="bs-drop-out absolute h-[22%] w-[22%] rounded-full bg-amber-300 shadow-[0_0_6px_rgba(249,115,22,0.9)]"
              style={{ ["--tx" as string]: d.tx, ["--ty" as string]: d.ty }}
            />
          ))}
        </div>
      )}
      <svg
        viewBox="0 0 40 40"
        className={`h-[90%] w-[90%] drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] ${
          isLast ? "bs-target-pop" : ""
        }`}
      >
        {/* Solid vivid orange-red disc */}
        <circle cx="20" cy="20" r="18" fill="#ea4324" />
        {/* Crisp dark crimson target rings */}
        <circle cx="20" cy="20" r="14.2" fill="none" stroke="#a61c0f" strokeWidth="2.4" />
        <circle cx="20" cy="20" r="7.5" fill="none" stroke="#a61c0f" strokeWidth="2.3" />
        {/* Clean crosshair ticks */}
        <line x1="20" y1="2.5" x2="20" y2="11" stroke="#a61c0f" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="20" y1="29" x2="20" y2="37.5" stroke="#a61c0f" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="2.5" y1="20" x2="11" y2="20" stroke="#a61c0f" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="29" y1="20" x2="37.5" y2="20" stroke="#a61c0f" strokeWidth="2.5" strokeLinecap="round" />
        {/* Center dot */}
        <circle cx="20" cy="20" r="2.6" fill="#a61c0f" />
      </svg>
    </div>
  );
}

/** Crisp white X mark with expanding water-splash rings & droplets on latest miss */
function MissMark({ isLast = false, fxSeq = 0 }: { isLast?: boolean; fxSeq?: number }) {
  return (
    <div className="pointer-events-none relative flex h-full w-full items-center justify-center">
      {isLast && (
        <div
          key={`sf-${fxSeq}`}
          className="pointer-events-none absolute inset-[-22%] z-30 flex items-center justify-center"
        >
          {/* Spiky icy-white water splash starburst (exact video splash style) */}
          <svg
            viewBox="0 0 64 64"
            className="bs-splash-puff h-full w-full drop-shadow-[0_1px_3px_rgba(0,0,0,0.28)]"
          >
            <path
              d="M32 4 L37 21 L52 10 L42 26 L60 28 L43 35 L54 50 L36 42 L32 60 L27 42 L10 51 L21 35 L4 29 L22 25 L12 10 L27 21 Z"
              fill="#dff4ff"
              stroke="#93c5fd"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M32 14 L35 25 L45 19 L38 29 L49 32 L38 35 L44 44 L34 38 L32 49 L29 38 L20 44 L26 35 L15 31 L26 28 L20 19 L29 25 Z"
              fill="#ffffff"
              opacity="0.92"
            />
          </svg>
          {/* Expanding water foam ring */}
          <span className="bs-splash-ring absolute h-[86%] w-[86%] rounded-full border-2 border-white/85" />
          {/* Flying water droplets */}
          {[
            { tx: "-12px", ty: "-10px" },
            { tx: "12px", ty: "-9px" },
            { tx: "-11px", ty: "9px" },
            { tx: "11px", ty: "10px" },
            { tx: "0px", ty: "-14px" },
          ].map((d, i) => (
            <span
              key={i}
              className="bs-drop-out absolute h-[16%] w-[16%] rounded-full bg-sky-100/95"
              style={{ ["--tx" as string]: d.tx, ["--ty" as string]: d.ty }}
            />
          ))}
        </div>
      )}
      <svg
        viewBox="0 0 24 24"
        className="h-[58%] w-[58%] text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
      >
        <line x1="5" y1="5" x2="19" y2="19" />
        <line x1="19" y1="5" x2="5" y2="19" />
      </svg>
    </div>
  );
}

export function BattleshipGame({
  difficulty,
  playerName,
  playerAvatar,
  playerFrameId,
  botName = "𝒍𝒐𝒌𝒊",
  botAvatar,
  onExit,
}: BattleshipGameProps) {
  const { customBanner } = useGameReward();
  const online = useOnlineMatch();
  const isOnline = online.isOnline;
  const oppName = isOnline ? online.opponent?.name || botName : botName;
  const oppAvatar = isOnline ? online.opponent?.photoUrl || botAvatar : botAvatar;
  const oppFrameId = isOnline ? online.opponent?.frameId || null : null;

  const storageKey = isOnline ? getFleetStorageKey(online.roomId, online.mySlot) : null;

  const [myFleet, setMyFleet] = useState<PlacedShip[]>(() => {
    if (storageKey) {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (isValidStoredFleet(parsed)) return parsed;
        }
      } catch {}
    }
    return generateRandomFleet();
  });
  const [botFleet, setBotFleet] = useState<PlacedShip[]>(() =>
    isOnline ? [] : generateRandomFleet()
  );
  const [myShots, setMyShots] = useState<CellShot[][]>(emptyShotGrid);
  const [oppShots, setOppShots] = useState<CellShot[][]>(emptyShotGrid);
  const [sunkEnemyShips, setSunkEnemyShips] = useState<SunkEnemyShip[]>([]);
  const [lastMyShot, setLastMyShot] = useState<[number, number] | null>(null);
  const [lastOppShot, setLastOppShot] = useState<[number, number] | null>(null);
  const [myFxSeq, setMyFxSeq] = useState(0);
  const [oppFxSeq, setOppFxSeq] = useState(0);
  const [phase, setPhase] = useState<Phase>("setup");
  const [myReady, setMyReady] = useState(false);
  const [oppReady, setOppReady] = useState(!isOnline);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [turn, setTurn] = useState<1 | 2>(() =>
    online.isOnline ? (online.turn === online.mySlot ? 1 : 2) : 1
  );
  const [awaitingResult, setAwaitingResult] = useState(false);
  const [pendingShot, setPendingShot] = useState<[number, number] | null>(null);
  const [statusMsg, setStatusMsg] = useState("اسحب السفن وافلتها لوضعها. اضغط على سفينة لتدويرها.");
  const [enemySunkCount, setEnemySunkCount] = useState(0);
  const [mySunkCount, setMySunkCount] = useState(0);
  const [winner, setWinner] = useState<0 | 1 | 2>(0);
  const [winReason, setWinReason] = useState("");
  const [surrenderStage, setSurrenderStage] = useState<"none" | "early" | "mid" | "late">("none");
  const [timeLeft, setTimeLeft] = useState(TURN_SECONDS);
  const [muted, setMuted] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);

  const setupGridRef = useRef<HTMLDivElement | null>(null);
  const mainAreaRef = useRef<HTMLElement | null>(null);
  const [boardSizes, setBoardSizes] = useState({ setup: 296, enemy: 268, mine: 162 });
  const dragRef = useRef<DragState | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const myFleetRef = useRef(myFleet);
  const botFleetRef = useRef(botFleet);
  const myShotsRef = useRef(myShots);
  const oppShotsRef = useRef(oppShots);
  const phaseRef = useRef(phase);
  const myReadyRef = useRef(myReady);
  const oppReadyRef = useRef(oppReady);
  const winnerRef = useRef(winner);
  const turnRef = useRef(turn);
  const enemySunkRef = useRef(enemySunkCount);
  const mySunkRef = useRef(mySunkCount);
  const pendingTimerRef = useRef<number | null>(null);

  myFleetRef.current = myFleet;
  botFleetRef.current = botFleet;
  myShotsRef.current = myShots;
  oppShotsRef.current = oppShots;
  phaseRef.current = phase;
  myReadyRef.current = myReady;
  oppReadyRef.current = oppReady;
  winnerRef.current = winner;
  turnRef.current = turn;
  enemySunkRef.current = enemySunkCount;
  mySunkRef.current = mySunkCount;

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
    preloadSunkBuffer(audioRef.current);
    return audioRef.current;
  }, []);

  useEffect(() => {
    if (
      storageKey &&
      (!isOnline || (online.status !== "connecting" && online.status !== "waiting")) &&
      myFleet.length === FLEET_DEFS.length
    ) {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(myFleet));
      } catch {}
    }
  }, [storageKey, isOnline, online.status, myFleet]);

  // Restore exact server-stored fleet when rejoining an active Battleship match
  useEffect(() => {
    if (!isOnline || online.isSpectator) return;
    const serverFleet = online.privateState?.myFleet;
    if (isValidStoredFleet(serverFleet)) {
      myFleetRef.current = serverFleet;
      setMyFleet(serverFleet);
    }
  }, [isOnline, online.isSpectator, online.privateState]);

  // Dynamically measure available center area so BOTH grids + text ALWAYS fit 100% inside viewport
  useEffect(() => {
    const el = mainAreaRef.current;
    if (!el) return;
    const recalc = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(220, rect.width);
      const h = Math.max(260, rect.height);
      // Setup: grid + caption(34) + buttons(48) + gaps(26)
      const setup = Math.floor(Math.max(180, Math.min(w - 16, h - 108, 308)));
      // Battle: compact 10x10 enemy grid + status text(36) + compact 10x10 my grid + gaps(20)
      const battleAvailH = Math.max(210, h - 56);
      const enemy = Math.floor(Math.max(144, Math.min(w - 20, battleAvailH * 0.59, 300)));
      const mine = Math.floor(Math.max(100, Math.min(w * 0.58, battleAvailH * 0.39, enemy * 0.64, 186)));
      setBoardSizes({ setup, enemy, mine });
    };
    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(el);
    window.addEventListener("resize", recalc);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", recalc);
    };
  }, []);

  const reset = useCallback(() => {
    const nextFleet = generateRandomFleet();
    setMyFleet(nextFleet);
    myFleetRef.current = nextFleet;
    if (!isOnline) {
      const bf = generateRandomFleet();
      setBotFleet(bf);
      botFleetRef.current = bf;
    }
    const emptyA = emptyShotGrid();
    const emptyB = emptyShotGrid();
    myShotsRef.current = emptyA;
    oppShotsRef.current = emptyB;
    setMyShots(emptyA);
    setOppShots(emptyB);
    setSunkEnemyShips([]);
    setLastMyShot(null);
    setLastOppShot(null);
    setPendingShot(null);
    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    setMyFxSeq(0);
    setOppFxSeq(0);
    setPhase("setup");
    phaseRef.current = "setup";
    setMyReady(false);
    myReadyRef.current = false;
    setOppReady(!isOnline);
    oppReadyRef.current = !isOnline;
    setDrag(null);
    dragRef.current = null;
    setAwaitingResult(false);
    setStatusMsg("اسحب السفن وافلتها لوضعها. اضغط على سفينة لتدويرها.");
    setEnemySunkCount(0);
    setMySunkCount(0);
    enemySunkRef.current = 0;
    mySunkRef.current = 0;
    setWinner(0);
    winnerRef.current = 0;
    setWinReason("");
    setSurrenderStage("none");
    setTimeLeft(TURN_SECONDS);
    setConfirmSurrender(false);
    if (!isOnline) {
      turnRef.current = 1;
      setTurn(1);
    }
  }, [isOnline]);

  // --- Drag & Tap-to-Rotate Setup Logic ---
  const rotateShip = useCallback(
    (shipId: string) => {
      if (phaseRef.current !== "setup" || myReadyRef.current) return;
      const fleet = myFleetRef.current;
      const ship = fleet.find((s) => s.id === shipId);
      if (!ship) return;
      const nextHoriz = !ship.horizontal;
      const { rows, cols } = shipDims({ len: ship.len, thick: ship.thick, horizontal: nextHoriz });
      // Try exact anchor first, then nudge cleanly back inside bounds if needed
      const baseR = Math.min(ship.r, SIZE - rows);
      const baseC = Math.min(ship.c, SIZE - cols);
      const candidates: Array<[number, number]> = [[baseR, baseC]];
      for (let d = 1; d <= 3; d++) {
        candidates.push([baseR - d, baseC], [baseR, baseC - d], [baseR + d, baseC], [baseR, baseC + d]);
      }
      const spot = candidates.find(([cr, cc]) =>
        canPlaceRect(fleet, ship.id, cr, cc, ship.len, ship.thick, nextHoriz)
      );
      if (!spot) return;
      const nextFleet = fleet.map((s) =>
        s.id === ship.id ? { ...s, r: spot[0], c: spot[1], horizontal: nextHoriz } : s
      );
      myFleetRef.current = nextFleet;
      setMyFleet(nextFleet);
      playSound(ensureAudio(), muted, "move");
    },
    [ensureAudio, muted]
  );

  const handleShipPointerDown = (e: React.PointerEvent<HTMLDivElement>, ship: PlacedShip) => {
    if (phase !== "setup" || myReady) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    const gridEl = setupGridRef.current;
    if (!gridEl) return;
    const rect = gridEl.getBoundingClientRect();
    const cellW = rect.width / SIZE;
    const cellH = rect.height / SIZE;
    const ptrR = (e.clientY - rect.top) / cellH;
    const ptrC = (e.clientX - rect.left) / cellW;

    const d: DragState = {
      shipId: ship.id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      offsetR: ptrR - ship.r,
      offsetC: ptrC - ship.c,
      moved: false,
      previewR: ship.r,
      previewC: ship.c,
      valid: true,
    };
    dragRef.current = d;
    setDrag(d);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handleSetupPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const curr = dragRef.current;
    if (!curr || curr.pointerId !== e.pointerId) return;
    const gridEl = setupGridRef.current;
    if (!gridEl) return;
    const dist = Math.hypot(e.clientX - curr.startX, e.clientY - curr.startY);
    const moved = curr.moved || dist > 6;
    const ship = myFleetRef.current.find((s) => s.id === curr.shipId);
    if (!ship) return;
    const rect = gridEl.getBoundingClientRect();
    const cellW = rect.width / SIZE;
    const cellH = rect.height / SIZE;
    const { rows, cols } = shipDims(ship);
    const rawR = Math.round((e.clientY - rect.top) / cellH - curr.offsetR);
    const rawC = Math.round((e.clientX - rect.left) / cellW - curr.offsetC);
    const previewR = Math.max(0, Math.min(SIZE - rows, rawR));
    const previewC = Math.max(0, Math.min(SIZE - cols, rawC));
    const valid = canPlaceRect(
      myFleetRef.current,
      ship.id,
      previewR,
      previewC,
      ship.len,
      ship.thick,
      ship.horizontal
    );
    const next: DragState = { ...curr, moved, previewR, previewC, valid };
    dragRef.current = next;
    setDrag(next);
  };

  const handleSetupPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const curr = dragRef.current;
    if (!curr || curr.pointerId !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
    dragRef.current = null;
    setDrag(null);
    if (!curr.moved) {
      rotateShip(curr.shipId);
      return;
    }
    if (curr.valid) {
      const nextFleet = myFleetRef.current.map((s) =>
        s.id === curr.shipId ? { ...s, r: curr.previewR, c: curr.previewC } : s
      );
      myFleetRef.current = nextFleet;
      setMyFleet(nextFleet);
      playSound(ensureAudio(), muted, "move");
    }
  };

  const handleLockReady = () => {
    if (online.isSpectator || phase !== "setup" || myReady) return;
    ensureAudio();
    playSound(audioRef.current, muted, "move");
    setMyReady(true);
    myReadyRef.current = true;
    if (isOnline) {
      setStatusMsg(oppReadyRef.current ? "جاري بدء المعركة..." : `لقد قدمت سفنك. بانتظار ${oppName}...`);
      online.sendMove("ready", { fleet: myFleetRef.current });
    } else {
      setPhase("battle");
      phaseRef.current = "battle";
      turnRef.current = 1;
      setTurn(1);
      setStatusMsg("دورك! اضغط على مربع لقصف أسطول الخصم.");
      setTimeLeft(TURN_SECONDS);
    }
  };

  const applyEnemyShotResult = useCallback(
    (
      r: number,
      c: number,
      result: "miss" | "hit" | "sunk",
      sunkShip?: SunkEnemyShip,
      lostAll?: boolean,
      isReplay = false,
      nextTurnSlot?: number
    ) => {
      const curShots = oppShotsRef.current;
      if (curShots[r][c] !== 0) return;
      const next = curShots.map((row) => row.slice());
      setLastOppShot([r, c]);
      if (!isReplay) setOppFxSeq((n) => n + 1);

      if (result === "miss") {
        next[r][c] = 1;
        oppShotsRef.current = next;
        setOppShots(next);
        const myNextTurn: 1 | 2 =
          typeof nextTurnSlot === "number" ? (nextTurnSlot === online.mySlot ? 1 : 2) : 1;
        turnRef.current = myNextTurn;
        setTurn(myNextTurn);
        setTimeLeft(TURN_SECONDS);
        if (!isReplay) {
          playSound(ensureAudio(), muted, "splash");
          setStatusMsg(`${oppName} أخطأ. إنه دورك.`);
        }
        return;
      }

      if (result === "sunk" && sunkShip) {
        const tempPlaced: PlacedShip = {
          id: sunkShip.id || `${sunkShip.r}-${sunkShip.c}`,
          kind: sunkShip.kind,
          len: sunkShip.len,
          thick: sunkShip.thick,
          r: sunkShip.r,
          c: sunkShip.c,
          horizontal: sunkShip.horizontal,
        };
        for (const [sr, sc] of getShipCells(tempPlaced)) next[sr][sc] = 3;
        mySunkRef.current += 1;
        setMySunkCount(mySunkRef.current);
      } else {
        next[r][c] = 2;
      }
      oppShotsRef.current = next;
      setOppShots(next);

      if (lostAll || mySunkRef.current >= FLEET_DEFS.length) {
        setWinner(2);
        winnerRef.current = 2;
        setPhase("finished");
        phaseRef.current = "finished";
        setWinReason(`أغرق ${oppName} جميع سفنك!`);
        return;
      }

      const myNextTurn: 1 | 2 =
        typeof nextTurnSlot === "number" ? (nextTurnSlot === online.mySlot ? 1 : 2) : 2;
      turnRef.current = myNextTurn;
      setTurn(myNextTurn);
      setTimeLeft(TURN_SECONDS);
      if (!isReplay) {
        playSound(ensureAudio(), muted, result === "sunk" ? "sunk" : "hit");
        setStatusMsg(
          result === "sunk"
            ? `${oppName} أغرق سفينة! ${oppName} يمكنه الهجوم مرة أخرى.`
            : `${oppName} أصاب سفينة! ${oppName} يمكنه الهجوم مرة أخرى.`
        );
      }
    },
    [online.mySlot, oppName, ensureAudio, muted]
  );

  const resolveEnemyShotOnMe = useCallback(
    (r: number, c: number) => {
      const curShots = oppShotsRef.current;
      if (curShots[r][c] !== 0) return;
      const fleet = myFleetRef.current;
      const hitShip = fleet.find((s) =>
        getShipCells(s).some(([sr, sc]) => sr === r && sc === c)
      );
      if (!hitShip) {
        applyEnemyShotResult(r, c, "miss");
        return;
      }
      const temp = curShots.map((row) => row.slice());
      temp[r][c] = 2;
      const cells = getShipCells(hitShip);
      const allHit = cells.every(([sr, sc]) => temp[sr][sc] >= 2);
      const lostAll = allHit && countRemainingCells(fleet, temp) === 0;
      applyEnemyShotResult(
        r,
        c,
        allHit ? "sunk" : "hit",
        allHit
          ? {
              id: hitShip.id,
              kind: hitShip.kind,
              len: hitShip.len,
              thick: hitShip.thick,
              r: hitShip.r,
              c: hitShip.c,
              horizontal: hitShip.horizontal,
            }
          : undefined,
        lostAll
      );
    },
    [applyEnemyShotResult]
  );

  const applyMyShotResult = useCallback(
    (
      r: number,
      c: number,
      result: "miss" | "hit" | "sunk",
      sunkShip?: SunkEnemyShip,
      lostAll?: boolean,
      isReplay = false,
      nextTurnSlot?: number
    ) => {
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      setPendingShot(null);
      setAwaitingResult(false);

      const cur = myShotsRef.current;
      if (cur[r][c] !== 0) return;
      const next = cur.map((row) => row.slice());
      setLastMyShot([r, c]);
      if (!isReplay) setMyFxSeq((n) => n + 1);

      if (result === "miss") {
        next[r][c] = 1;
        myShotsRef.current = next;
        setMyShots(next);
        const myNextTurn: 1 | 2 =
          isOnline && typeof nextTurnSlot === "number"
            ? nextTurnSlot === online.mySlot
              ? 1
              : 2
            : 2;
        turnRef.current = myNextTurn;
        setTurn(myNextTurn);
        setTimeLeft(TURN_SECONDS);
        if (!isReplay) {
          playSound(ensureAudio(), muted, "splash");
          setStatusMsg(`أخطأت! إنه دور ${oppName}.`);
        }
        return;
      }

      if (result === "sunk" && sunkShip) {
        const tempPlaced: PlacedShip = {
          id: sunkShip.id || `${sunkShip.r}-${sunkShip.c}`,
          kind: sunkShip.kind,
          len: sunkShip.len,
          thick: sunkShip.thick,
          r: sunkShip.r,
          c: sunkShip.c,
          horizontal: sunkShip.horizontal,
        };
        for (const [sr, sc] of getShipCells(tempPlaced)) next[sr][sc] = 3;
        setSunkEnemyShips((prev) =>
          prev.some((x) => x.r === sunkShip.r && x.c === sunkShip.c && x.kind === sunkShip.kind)
            ? prev
            : [...prev, sunkShip]
        );
        enemySunkRef.current += 1;
        setEnemySunkCount(enemySunkRef.current);
      } else {
        next[r][c] = 2;
      }
      myShotsRef.current = next;
      setMyShots(next);

      if (lostAll || enemySunkRef.current >= FLEET_DEFS.length) {
        setWinner(1);
        winnerRef.current = 1;
        setPhase("finished");
        phaseRef.current = "finished";
        setWinReason("أغرقت أسطول الخصم بالكامل!");
        return;
      }

      const myNextTurn: 1 | 2 =
        isOnline && typeof nextTurnSlot === "number"
          ? nextTurnSlot === online.mySlot
            ? 1
            : 2
          : 1;
      turnRef.current = myNextTurn;
      setTurn(myNextTurn);
      setTimeLeft(TURN_SECONDS);
      if (!isReplay) {
        playSound(ensureAudio(), muted, result === "sunk" ? "sunk" : "hit");
        setStatusMsg(
          result === "sunk"
            ? "أغرقت سفينة! يمكنك الهجوم مرة أخرى."
            : "إصابة مباشرة! يمكنك الهجوم مرة أخرى."
        );
      }
    },
    [oppName, ensureAudio, muted, isOnline, online.mySlot]
  );

  const fireAtEnemy = useCallback(
    (r: number, c: number) => {
      if (online.isSpectator) return;
      if (phaseRef.current !== "battle" || winnerRef.current !== 0 || awaitingResult) return;
      if (turnRef.current !== 1) return;
      if (myShotsRef.current[r][c] !== 0) return;
      ensureAudio();

      if (isOnline) {
        playSound(ensureAudio(), muted, "fire");
        setAwaitingResult(true);
        setPendingShot([r, c]);
        setStatusMsg("جاري إطلاق القذيفة...");
        if (pendingTimerRef.current !== null) {
          window.clearTimeout(pendingTimerRef.current);
        }
        pendingTimerRef.current = window.setTimeout(() => {
          pendingTimerRef.current = null;
          setAwaitingResult(false);
          setPendingShot(null);
          if (phaseRef.current === "battle" && winnerRef.current === 0 && turnRef.current === 1) {
            setStatusMsg("لم يصل الرد — اضغط للمحاولة مجدداً.");
          }
        }, 3500);
        online.sendMove("shot", { r, c });
        return;
      }

      const hitShip = botFleetRef.current.find((s) =>
        getShipCells(s).some(([sr, sc]) => sr === r && sc === c)
      );
      if (!hitShip) {
        applyMyShotResult(r, c, "miss");
        return;
      }
      const temp = myShotsRef.current.map((row) => row.slice());
      temp[r][c] = 2;
      const cells = getShipCells(hitShip);
      const allHit = cells.every(([sr, sc]) => temp[sr][sc] >= 2);
      const lostAll = allHit && countRemainingCells(botFleetRef.current, temp) === 0;
      applyMyShotResult(
        r,
        c,
        allHit ? "sunk" : "hit",
        allHit
          ? {
              id: hitShip.id,
              kind: hitShip.kind,
              len: hitShip.len,
              thick: hitShip.thick,
              r: hitShip.r,
              c: hitShip.c,
              horizontal: hitShip.horizontal,
            }
          : undefined,
        lostAll
      );
    },
    [isOnline, online, awaitingResult, applyMyShotResult, ensureAudio, muted]
  );

  const resolveEnemyRef = useRef(resolveEnemyShotOnMe);
  resolveEnemyRef.current = resolveEnemyShotOnMe;
  const applyEnemyRef = useRef(applyEnemyShotResult);
  applyEnemyRef.current = applyEnemyShotResult;
  const applyResultRef = useRef(applyMyShotResult);
  applyResultRef.current = applyMyShotResult;

  // Clean up safety timer on unmount
  useEffect(() => {
    return () => {
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
    };
  }, []);

  // Online event sync (server-authoritative — both players + spectators get exact same shot_result)
  useEffect(() => {
    if (!isOnline) return;
    return online.subscribe((pkt) => {
      if (pkt.type === "rematch_start") {
        reset();
        const t: 1 | 2 = pkt.turn === online.mySlot ? 1 : 2;
        turnRef.current = t;
        setTurn(t);
        return;
      }
      if (pkt.type !== "event") return;
      const { kind, fromSlot, nextTurn, payload } = pkt.event;
      const p = (payload || {}) as Record<string, unknown>;

      if (kind === "bs_ready") {
        const readySlot = typeof p.slot === "number" ? p.slot : fromSlot;
        if (readySlot === online.mySlot) {
          setMyReady(true);
          myReadyRef.current = true;
        } else {
          setOppReady(true);
          oppReadyRef.current = true;
        }
        return;
      }

      if (kind === "battle_start") {
        const startSlot = typeof p.turn === "number" ? p.turn : nextTurn;
        const myTurn: 1 | 2 = startSlot === online.mySlot ? 1 : 2;
        setMyReady(true);
        myReadyRef.current = true;
        setOppReady(true);
        oppReadyRef.current = true;
        setPhase("battle");
        phaseRef.current = "battle";
        turnRef.current = myTurn;
        setTurn(myTurn);
        setAwaitingResult(false);
        setPendingShot(null);
        setTimeLeft(TURN_SECONDS);
        setStatusMsg(
          myTurn === 1 ? "دورك! اضغط على مربع لقصف الخصم." : `بانتظار هجوم ${oppName}...`
        );
        return;
      }

      if (kind === "shot_result") {
        const r = Number(p.r);
        const c = Number(p.c);
        const result = p.result as "miss" | "hit" | "sunk";
        const sunkShip = p.sunkShip as SunkEnemyShip | undefined;
        const lostAll = Boolean(p.lostAll);
        const shooterSlot = typeof p.shooterSlot === "number" ? p.shooterSlot : fromSlot;
        if (!Number.isInteger(r) || !Number.isInteger(c)) return;
        const isMyShot = shooterSlot === online.mySlot;
        if (isMyShot) {
          applyResultRef.current(r, c, result, sunkShip, lostAll, pkt.isReplay, nextTurn);
        } else {
          applyEnemyRef.current(r, c, result, sunkShip, lostAll, pkt.isReplay, nextTurn);
        }
      }
    });
  }, [isOnline, online, reset, oppName]);

  // Forfeit sync
  useEffect(() => {
    if (!isOnline || online.status !== "finished" || winner !== 0) return;
    if (online.winReason === "forfeit") {
      const iWon = online.winnerSlot === online.mySlot;
      setWinner(iWon ? 1 : 2);
      setPhase("finished");
      setWinReason(iWon ? `استسلم ${oppName}!` : "اخترت الاستسلام");
    }
  }, [isOnline, online.status, online.winnerSlot, online.winReason, online.mySlot, winner, oppName]);

  // Bot turn (offline)
  useEffect(() => {
    if (isOnline || phase !== "battle" || turn !== 2 || winner !== 0 || confirmSurrender) return;
    const t = window.setTimeout(() => {
      const target = pickBotTarget(oppShotsRef.current, difficulty);
      if (target) resolveEnemyRef.current(target[0], target[1]);
    }, 680);
    return () => window.clearTimeout(t);
  }, [isOnline, phase, turn, winner, confirmSurrender, difficulty, oppShots]);

  // Turn timer
  useEffect(() => {
    if (online.isSpectator || phase !== "battle" || winner !== 0 || confirmSurrender || awaitingResult) return;
    if (timeLeft <= 0) {
      if (turn === 1) {
        const avail: Array<[number, number]> = [];
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            if (myShotsRef.current[r][c] === 0) avail.push([r, c]);
          }
        }
        if (avail.length) {
          const pick = avail[Math.floor(Math.random() * avail.length)];
          fireAtEnemy(pick[0], pick[1]);
        }
      }
      return;
    }
    const id = window.setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [phase, timeLeft, turn, winner, confirmSurrender, awaitingResult, fireAtEnemy]);

  const handleConfirmSurrender = () => {
    const fired = myShots.flat().filter((v) => v !== 0).length;
    const stage: "early" | "mid" | "late" = fired >= 20 ? "late" : fired >= 7 ? "mid" : "early";
    setConfirmSurrender(false);
    setSurrenderStage(stage);
    setWinner(2);
    setPhase("finished");
    setWinReason("اخترت الاستسلام");
    if (isOnline) online.forfeit();
  };

  const isOver = winner !== 0;
  const oppBanner = isOnline ? online.opponent?.bannerUrl || null : null;
  const myBanner = online.isSpectator
    ? online.me?.bannerUrl || null
    : (isOnline ? online.me?.bannerUrl : null) || customBanner;

  const oppBannerEl = useMemo(
    () => (
      <div
        className={`relative flex min-w-0 items-center gap-2 overflow-hidden rounded-2xl transition-all ${
          oppBanner
            ? "border border-white/35 px-2.5 py-1 shadow-md"
            : phase === "battle" && turn === 2
              ? "bg-white/15 px-2.5 py-1 ring-1 ring-sky-200/70 backdrop-blur-sm"
              : "px-1 py-0.5"
        }`}
      >
        <PlayerBannerBg src={oppBanner} className="opacity-100" overlayClassName="bg-[#092942]/55" />
        {phase === "battle" && turn === 2 && !isOver && (
          <span className="relative z-10 text-base font-black text-amber-300 tabular-nums drop-shadow">
            {timeLeft}
          </span>
        )}
        <span className="relative z-10 max-w-[126px] truncate text-sm font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
          {oppName}
        </span>
        <PlayerAvatar
          name={oppName}
          photoUrl={oppAvatar}
          frameId={oppFrameId}
          isBot={!isOnline}
          size="sm"
          className="relative z-10 ring-2 ring-white/45 shadow-md"
        />
      </div>
    ),
    [oppBanner, phase, turn, isOver, timeLeft, oppName, oppAvatar, oppFrameId, isOnline]
  );

  return (
    <div
      onPointerDownCapture={ensureAudio}
      className="relative flex h-dvh max-h-dvh w-full flex-col items-center justify-between overflow-hidden px-3 pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))] select-none"
      dir="ltr"
      style={{
        background:
          "radial-gradient(circle at 22% 18%, #3ba4cc 0%, rgba(59,164,204,0) 48%), radial-gradient(circle at 80% 72%, #298db8 0%, rgba(41,141,184,0) 52%), linear-gradient(180deg, #1b658f 0%, #247ca6 42%, #195b85 78%, #0e3f60 100%)",
      }}
    >
      <OceanRocks />

      {/* Top Opponent HUD (compact so both boards always fit comfortably) */}
      <header
        className={`relative z-20 flex w-full max-w-[420px] shrink-0 items-center justify-between gap-2 transition-all duration-500 ${
          isOver ? "pointer-events-none -translate-y-4 opacity-0" : "opacity-100"
        }`}
      >
        <div
          className="flex items-center gap-1.5 rounded-xl bg-[#0b2e47]/55 px-2.5 py-1 text-xs font-extrabold text-white tabular-nums ring-1 ring-white/20 backdrop-blur-sm"
          dir="rtl"
        >
          <span>أُغرق: {enemySunkCount}/{FLEET_DEFS.length}</span>
        </div>
        {oppBannerEl}
      </header>

      {/* Center Ocean Grids (measured via ResizeObserver for 100% viewport fit) */}
      <main
        ref={mainAreaRef}
        className="relative z-10 flex min-h-0 w-full max-w-[400px] flex-1 flex-col items-center justify-center gap-2 overflow-hidden py-1 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          transform: isOver ? "translateY(-19vh) scale(0.58)" : "translateY(0) scale(1)",
        }}
      >
        {phase === "setup" ? (
          <>
            {/* Crisp Open-Ocean 8x8 Setup Grid with Drag & Rotate Golden Warships */}
            <div
              ref={setupGridRef}
              onPointerMove={handleSetupPointerMove}
              onPointerUp={handleSetupPointerUp}
              onPointerCancel={handleSetupPointerUp}
              className="relative shrink-0 touch-none border border-white/60 bg-[#12557d]/25 shadow-[0_12px_32px_rgba(4,24,42,0.32)]"
              style={{ width: boardSizes.setup, height: boardSizes.setup }}
            >
              {/* Grid lines (10x10) */}
              <div className="pointer-events-none grid h-full w-full grid-cols-10 grid-rows-10">
                {Array.from({ length: SIZE * SIZE }).map((_, idx) => (
                  <div
                    key={idx}
                    className="border-[0.5px] border-white/35"
                  />
                ))}
              </div>

              {/* Placed Drag-Ghost Preview */}
              {drag && (() => {
                const ship = myFleet.find((s) => s.id === drag.shipId);
                if (!ship || !drag.moved) return null;
                const { rows, cols } = shipDims(ship);
                return (
                  <div
                    className={`pointer-events-none absolute z-10 transition-all duration-75 ${
                      drag.valid
                        ? "bg-sky-200/35 ring-2 ring-white/80"
                        : "bg-rose-500/40 ring-2 ring-rose-300"
                    }`}
                    style={{
                      left: `${(drag.previewC / SIZE) * 100}%`,
                      top: `${(drag.previewR / SIZE) * 100}%`,
                      width: `${(cols / SIZE) * 100}%`,
                      height: `${(rows / SIZE) * 100}%`,
                    }}
                  />
                );
              })()}

              {/* Real Top-Down Illustrated Warships */}
              {myFleet.map((ship) => {
                const { rows, cols } = shipDims(ship);
                const isDragging = drag?.shipId === ship.id && drag.moved;
                const drawR = isDragging ? drag.previewR : ship.r;
                const drawC = isDragging ? drag.previewC : ship.c;
                return (
                  <div
                    key={ship.id}
                    onPointerDown={(e) => handleShipPointerDown(e, ship)}
                    className={`absolute z-20 p-[2px] transition-[left,top,transform,opacity] ${
                      myReady ? "cursor-default" : isDragging ? "cursor-grabbing scale-[1.04] opacity-90 duration-0" : "cursor-grab duration-150"
                    }`}
                    style={{
                      left: `${(drawC / SIZE) * 100}%`,
                      top: `${(drawR / SIZE) * 100}%`,
                      width: `${(cols / SIZE) * 100}%`,
                      height: `${(rows / SIZE) * 100}%`,
                    }}
                  >
                    <ShipArtwork kind={ship.kind} horizontal={ship.horizontal} />
                  </div>
                );
              })}
            </div>

            {/* Clean Setup Instructions (matching video) */}
            <p
              dir="rtl"
              className="shrink-0 px-2 text-center text-[13.5px] font-black leading-snug text-white drop-shadow-[0_1px_5px_rgba(0,0,0,0.45)]"
            >
              {statusMsg}
            </p>

            {/* Twin Bottom Action Buttons: Left dark slate عشوائي | Right DARK BLUE جاهز */}
            {!myReady && (
              <div className="grid w-full max-w-[300px] shrink-0 grid-cols-2 gap-3.5" dir="ltr">
                <button
                  type="button"
                  onClick={() => {
                    setMyFleet(generateRandomFleet());
                    playSound(ensureAudio(), muted, "move");
                  }}
                  className="h-[42px] cursor-pointer rounded-md border border-slate-500/40 bg-[#1e3547] text-[14px] font-black text-white shadow-[0_6px_16px_rgba(0,0,0,0.35)] transition hover:bg-[#27445b] active:scale-95"
                >
                  عشوائي
                </button>
                <button
                  type="button"
                  onClick={handleLockReady}
                  className="h-[42px] cursor-pointer rounded-md border border-blue-400/50 bg-gradient-to-b from-[#1e4fd6] to-[#132f7d] text-[14px] font-black text-white shadow-[0_6px_18px_rgba(12,35,96,0.52)] transition hover:from-[#255beb] hover:to-[#183b99] active:scale-95"
                >
                  جاهز
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            {/* Compact Enemy Radar Grid (fits completely above status & own fleet) */}
            <div
              className="relative shrink-0 border border-white/60 bg-[#12557d]/25 shadow-[0_12px_32px_rgba(4,24,42,0.32)]"
              style={{ width: boardSizes.enemy, height: boardSizes.enemy }}
            >
              {/* Revealed Sunk Enemy Ships Underneath Marks */}
              {sunkEnemyShips.map((s, idx) => {
                const { rows, cols } = shipDims(s);
                return (
                  <div
                    key={`${s.kind}-${s.r}-${s.c}-${idx}`}
                    className="pointer-events-none absolute z-10 p-[1px]"
                    style={{
                      left: `${(s.c / SIZE) * 100}%`,
                      top: `${(s.r / SIZE) * 100}%`,
                      width: `${(cols / SIZE) * 100}%`,
                      height: `${(rows / SIZE) * 100}%`,
                    }}
                  >
                    <ShipArtwork kind={s.kind} horizontal={s.horizontal} />
                  </div>
                );
              })}

              <div className="relative z-20 grid h-full w-full grid-cols-10 grid-rows-10">
                {Array.from({ length: SIZE }).map((_, r) =>
                  Array.from({ length: SIZE }).map((__, c) => {
                    const val = myShots[r][c];
                    const clickable = !online.isSpectator && !isOver && turn === 1 && !awaitingResult && val === 0;
                    const isLast = lastMyShot?.[0] === r && lastMyShot?.[1] === c;
                    const isPending = val === 0 && pendingShot?.[0] === r && pendingShot?.[1] === c;
                    return (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        disabled={!clickable}
                        onClick={() => {
                          ensureAudio();
                          fireAtEnemy(r, c);
                        }}
                        className={`relative flex items-center justify-center border-[0.5px] border-white/35 transition-colors ${
                          clickable
                            ? "cursor-pointer hover:bg-white/15 active:bg-white/25"
                            : "cursor-default"
                        }`}
                      >
                        {isPending && (
                          <span className="h-[68%] w-[68%] animate-ping rounded-full border-2 border-amber-300/90 bg-amber-200/20" />
                        )}
                        {val === 1 && <MissMark isLast={isLast} fxSeq={myFxSeq} />}
                        {(val === 2 || val === 3) && <HitBurst isLast={isLast} fxSeq={myFxSeq} />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Clean Center Arabic Battle Status Message (exact video layout) */}
            {!isOver && (
              <p
                dir="rtl"
                className="flex min-h-[30px] shrink-0 items-center justify-center px-2 text-center text-[13px] font-black leading-tight text-white drop-shadow-[0_1px_5px_rgba(0,0,0,0.5)]"
              >
                {statusMsg}
              </p>
            )}

            {/* Centered Compact My Fleet Grid Directly Below (100% visible, never clipped) */}
            {!isOver && (
              <div
                className="relative shrink-0 border border-white/60 bg-[#12557d]/30 shadow-[0_10px_24px_rgba(4,24,42,0.38)]"
                style={{ width: boardSizes.mine, height: boardSizes.mine }}
              >
                <div className="pointer-events-none grid h-full w-full grid-cols-10 grid-rows-10">
                  {Array.from({ length: SIZE * SIZE }).map((_, idx) => (
                    <div key={idx} className="border-[0.5px] border-white/30" />
                  ))}
                </div>

                {/* My Illustrated Golden Warships (always 100% opaque even when sunk) */}
                {myFleet.map((ship) => {
                  const { rows, cols } = shipDims(ship);
                  return (
                    <div
                      key={ship.id}
                      className="pointer-events-none absolute z-10 p-[1px]"
                      style={{
                        left: `${(ship.c / SIZE) * 100}%`,
                        top: `${(ship.r / SIZE) * 100}%`,
                        width: `${(cols / SIZE) * 100}%`,
                        height: `${(rows / SIZE) * 100}%`,
                      }}
                    >
                      <ShipArtwork kind={ship.kind} horizontal={ship.horizontal} />
                    </div>
                  );
                })}

                {/* Incoming Shots Overlay (10x10) */}
                <div className="pointer-events-none absolute inset-0 z-20 grid grid-cols-10 grid-rows-10">
                  {Array.from({ length: SIZE }).map((_, r) =>
                    Array.from({ length: SIZE }).map((__, c) => {
                      const val = oppShots[r][c];
                      const isLast = lastOppShot?.[0] === r && lastOppShot?.[1] === c;
                      return (
                        <div key={`${r}-${c}`} className="flex items-center justify-center">
                          {val === 1 && <MissMark isLast={isLast} fxSeq={oppFxSeq} />}
                          {(val === 2 || val === 3) && <HitBurst isLast={isLast} fxSeq={oppFxSeq} />}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Bottom Player HUD (compact so both boards always fit comfortably) */}
      <footer
        className={`relative z-20 flex w-full max-w-[420px] shrink-0 items-center justify-between gap-2 transition-all duration-500 ${
          isOver ? "pointer-events-none translate-y-4 opacity-0" : "opacity-100"
        }`}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? "تشغيل الصوت" : "كتم الصوت"}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-[#0d3552]/80 text-white shadow-md backdrop-blur-sm transition hover:bg-[#144b72] active:scale-95"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setConfirmSurrender(true)}
            aria-label="استسلام"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-[#0d3552]/80 text-white shadow-md backdrop-blur-sm transition hover:bg-[#144b72] active:scale-95"
          >
            <Flag className="h-4 w-4" />
          </button>
        </div>

        <div
          className={`relative flex min-w-0 items-center gap-2 overflow-hidden rounded-2xl transition-all ${
            myBanner
              ? "border border-white/35 px-2.5 py-1 shadow-md"
              : phase === "battle" && turn === 1
                ? "bg-white/15 px-2.5 py-1 ring-1 ring-amber-300/70 backdrop-blur-sm"
                : "px-1 py-0.5"
          }`}
        >
          <PlayerBannerBg src={myBanner} className="opacity-100" overlayClassName="bg-[#092942]/55" />
          {phase === "battle" && turn === 1 && !isOver && (
            <span className="relative z-10 text-base font-black text-amber-300 tabular-nums drop-shadow">
              {timeLeft}
            </span>
          )}
          <span className="relative z-10 max-w-[126px] truncate text-sm font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
            {playerName || "انت"}
          </span>
          <PlayerAvatar
            name={playerName}
            photoUrl={playerAvatar}
            frameId={playerFrameId}
            size="sm"
            className="relative z-10 ring-2 ring-white/45 shadow-md"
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
          outcome={winner === 1 ? "win" : "loss"}
          reason={winReason}
          scoreText={`${enemySunkCount} - ${mySunkCount}`}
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

import {
  BASE_SPEED,
  BLOCK_H,
  GRAVITY,
  INITIAL_BLOCK_W,
  LANE_W,
  MAX_SPEED,
  SPEED_INCREMENT,
  type DropOutcome,
  type LaneRuntime,
  type LaneTheme,
  type TowerBlock,
} from "./stackTypes";

export function createInitialLane(
  id: string,
  name: string,
  theme: LaneTheme
): LaneRuntime {
  const baseX = (LANE_W - INITIAL_BLOCK_W) / 2;
  const baseBlock: TowerBlock = {
    x: baseX,
    width: INITIAL_BLOCK_W,
    level: 0,
    perfect: false,
    flashTimer: 0,
  };

  return {
    id,
    name,
    theme,
    blocks: [baseBlock],
    activeX: 4,
    activeWidth: INITIAL_BLOCK_W,
    activeDir: 1,
    speed: BASE_SPEED,
    score: 0,
    perfectStreak: 0,
    maxPerfectStreak: 0,
    perfectCount: 0,
    fallen: false,
    withdrawn: false,
    fallingPieces: [],
    badges: [],
    cameraY: 0,
    hasTappedOnce: false,
  };
}

export function stepLaneMovement(lane: LaneRuntime, dt: number): void {
  const clampedDt = Math.min(dt, 0.05);

  if (!lane.fallen && !lane.withdrawn) {
    lane.activeX += lane.activeDir * lane.speed * clampedDt;
    const minX = 0;
    const maxX = Math.max(0, LANE_W - lane.activeWidth);
    if (lane.activeX <= minX) {
      lane.activeX = minX;
      lane.activeDir = 1;
    } else if (lane.activeX >= maxX) {
      lane.activeX = maxX;
      lane.activeDir = -1;
    }
  }

  for (const b of lane.blocks) {
    if (b.flashTimer > 0) {
      b.flashTimer = Math.max(0, b.flashTimer - clampedDt);
    }
  }

  for (let i = lane.fallingPieces.length - 1; i >= 0; i--) {
    const p = lane.fallingPieces[i];
    p.x += p.vx * clampedDt;
    p.vy -= GRAVITY * clampedDt;
    p.y += p.vy * clampedDt;
    p.angle += p.angVel * clampedDt;
    if (p.y < lane.cameraY - 320) {
      lane.fallingPieces.splice(i, 1);
    }
  }

  for (let i = lane.badges.length - 1; i >= 0; i--) {
    const badge = lane.badges[i];
    badge.age += clampedDt;
    if (badge.kind === "perfect" && badge.age >= badge.duration) {
      lane.badges.splice(i, 1);
    }
  }

  // Smooth camera tracking once tower grows above 6 blocks
  const stackTopLevels = Math.max(0, lane.blocks.length - 6);
  const targetCameraY = stackTopLevels * BLOCK_H;
  lane.cameraY += (targetCameraY - lane.cameraY) * Math.min(1, clampedDt * 8.5);
}

export function dropLaneBlock(lane: LaneRuntime): DropOutcome | null {
  if (lane.fallen || lane.withdrawn) return null;
  lane.hasTappedOnce = true;

  const prev = lane.blocks[lane.blocks.length - 1];
  const level = prev.level + 1;
  const blockWorldY = level * BLOCK_H;

  const delta = lane.activeX - prev.x;
  const perfectTolerance = Math.max(4.5, Math.min(7.5, prev.width * 0.055));

  // Case 1: Exact / Perfect placement ("بالضبط")
  if (Math.abs(delta) <= perfectTolerance) {
    lane.blocks.push({
      x: prev.x,
      width: prev.width,
      level,
      perfect: true,
      flashTimer: 0.3,
    });
    lane.perfectStreak += 1;
    lane.perfectCount += 1;
    if (lane.perfectStreak > lane.maxPerfectStreak) {
      lane.maxPerfectStreak = lane.perfectStreak;
    }
    lane.score += 2;

    lane.badges.push({
      text: "بالضبط",
      kind: "perfect",
      x: prev.x + prev.width / 2,
      y: blockWorldY + BLOCK_H + 14,
      age: 0,
      duration: 0.78,
    });

    spawnNextActiveBlock(lane, level, prev.width);
    return {
      kind: "perfect",
      score: lane.score,
      streak: lane.perfectStreak,
      level,
      placedX: prev.x,
      placedWidth: prev.width,
      delta,
    };
  }

  // Compute overlap
  const overlapLeft = Math.max(lane.activeX, prev.x);
  const overlapRight = Math.min(
    lane.activeX + lane.activeWidth,
    prev.x + prev.width
  );
  const overlapWidth = overlapRight - overlapLeft;

  // Case 2: Complete miss ("طحت")
  if (overlapWidth <= 2.5) {
    lane.fallen = true;
    lane.perfectStreak = 0;

    const missDir = delta < 0 ? -1 : 1;
    lane.fallingPieces.push({
      x: lane.activeX,
      y: blockWorldY,
      width: lane.activeWidth,
      height: BLOCK_H,
      vx: missDir * 55,
      vy: -25,
      angle: 0,
      angVel: missDir * 3.4,
      level,
      alpha: 1,
    });

    lane.badges.push({
      text: "طحت",
      kind: "fell",
      x: LANE_W / 2,
      y: blockWorldY + BLOCK_H + 18,
      age: 0,
      duration: 999,
    });

    return {
      kind: "miss",
      score: lane.score,
      streak: 0,
      level,
      placedX: lane.activeX,
      placedWidth: lane.activeWidth,
      delta,
    };
  }

  // Case 3: Partial overlap -> slice overhanging portion
  lane.blocks.push({
    x: overlapLeft,
    width: overlapWidth,
    level,
    perfect: false,
    flashTimer: 0,
  });
  lane.perfectStreak = 0;
  lane.score += 1;

  if (delta < 0) {
    const sliceWidth = prev.x - lane.activeX;
    lane.fallingPieces.push({
      x: lane.activeX,
      y: blockWorldY,
      width: sliceWidth,
      height: BLOCK_H,
      vx: -48 - (level % 3) * 10,
      vy: -15,
      angle: 0,
      angVel: -3.2,
      level,
      alpha: 1,
    });
  } else {
    const sliceX = prev.x + prev.width;
    const sliceWidth = lane.activeX + lane.activeWidth - sliceX;
    lane.fallingPieces.push({
      x: sliceX,
      y: blockWorldY,
      width: sliceWidth,
      height: BLOCK_H,
      vx: 48 + (level % 3) * 10,
      vy: -15,
      angle: 0,
      angVel: 3.2,
      level,
      alpha: 1,
    });
  }

  spawnNextActiveBlock(lane, level, overlapWidth);
  return {
    kind: "slice",
    score: lane.score,
    streak: 0,
    level,
    placedX: overlapLeft,
    placedWidth: overlapWidth,
    delta,
  };
}

function spawnNextActiveBlock(
  lane: LaneRuntime,
  level: number,
  width: number
): void {
  lane.activeWidth = width;
  const fromLeft = level % 2 === 1;
  lane.activeX = fromLeft ? 2 : Math.max(0, LANE_W - width - 2);
  lane.activeDir = fromLeft ? 1 : -1;
  lane.speed = Math.min(MAX_SPEED, BASE_SPEED + level * SPEED_INCREMENT);
}

export function checkMatchEnd(
  left: LaneRuntime,
  right: LaneRuntime
): { finished: boolean; winnerSide: "left" | "right" | "draw" | null } {
  if (left.withdrawn && !right.withdrawn) {
    return { finished: true, winnerSide: "right" };
  }
  if (right.withdrawn && !left.withdrawn) {
    return { finished: true, winnerSide: "left" };
  }

  if (left.fallen && right.fallen) {
    if (left.score > right.score) return { finished: true, winnerSide: "left" };
    if (right.score > left.score) return { finished: true, winnerSide: "right" };
    return { finished: true, winnerSide: "draw" };
  }

  if (left.fallen && !right.fallen && right.score > left.score) {
    return { finished: true, winnerSide: "right" };
  }

  if (right.fallen && !left.fallen && left.score > right.score) {
    return { finished: true, winnerSide: "left" };
  }

  return { finished: false, winnerSide: null };
}

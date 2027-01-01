import {
  checkMatchEnd,
  createInitialLane,
  dropLaneBlock,
  stepLaneMovement,
} from "./stackPhysics";
import { stackSound } from "./stackSound";
import {
  BLOCK_H,
  INITIAL_BLOCK_W,
  LANE_W,
  type DifficultyLevel,
  type LaneRuntime,
  type OnlineLaneDropPayload,
  type StackMatchResult,
  type StackMode,
} from "./stackTypes";

export interface StackHudState {
  leftScore: number;
  rightScore: number;
  leftFallen: boolean;
  rightFallen: boolean;
  countdown: number | null;
  phase: "countdown" | "playing" | "finished";
}

export interface StackMatchConfig {
  mode: StackMode;
  difficulty: DifficultyLevel;
  playerName: string;
  opponentName: string;
  isSpectator?: boolean;
  onLocalOnlineDrop?: (payload: OnlineLaneDropPayload) => void;
  onLocalOnlinePos?: (pos: {
    activeX: number;
    activeDir: 1 | -1;
    speed: number;
    activeWidth: number;
  }) => void;
}

export interface StackEngineCallbacks {
  onHud: (hud: StackHudState) => void;
  onMatchEnd: (result: StackMatchResult) => void;
}

interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
}

interface Star {
  x: number;
  y: number;
  radius: number;
  phase: number;
  twinkleSpeed: number;
  isSparkle: boolean;
}

export class StackDuelEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private config: StackMatchConfig;
  private callbacks: StackEngineCallbacks;

  private rafId: number | null = null;
  private lastTs = 0;
  private disposed = false;

  private leftLane: LaneRuntime;
  private rightLane: LaneRuntime;

  private phase: "countdown" | "playing" | "finished" = "countdown";
  private countdownTimer = 3.0;
  private lastCountdownInt = 4;
  private resultEmitted = false;

  // Bot AI state
  private botTargetX = 0;
  private botElapsedOnBlock = 0;
  private botMinWait = 0.42;

  // Online ephemeral position sync timer
  private posSyncTimer = 0;

  // Night sky elements
  private clouds: Cloud[];
  private stars: Star[];
  private elapsedClock = 0;

  constructor(
    canvas: HTMLCanvasElement,
    config: StackMatchConfig,
    callbacks: StackEngineCallbacks
  ) {
    this.canvas = canvas;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Could not acquire 2D canvas context");
    }
    this.ctx = context;
    this.config = config;
    this.callbacks = callbacks;

    this.leftLane = createInitialLane("left", config.opponentName, "blue");
    this.rightLane = createInitialLane("right", config.playerName, "red");

    this.clouds = [
      { x: 0.14, y: 0.22, scale: 0.92, speed: 0.007 },
      { x: 0.82, y: 0.24, scale: 1.04, speed: 0.0055 },
      { x: 0.39, y: 0.35, scale: 0.76, speed: 0.0095 },
      { x: 0.68, y: 0.45, scale: 1.1, speed: 0.0065 },
      { x: 0.18, y: 0.57, scale: 0.84, speed: 0.0085 },
    ];

    this.stars = Array.from({ length: 34 }, (_, i) => {
      const sx = ((i * 73 + 19) % 97) / 97;
      const sy = ((i * 41 + 11) % 68) / 100 + 0.03;
      return {
        x: sx,
        y: sy,
        radius: i % 5 === 0 ? 2.2 : i % 2 === 0 ? 1.5 : 1.1,
        phase: i * 0.9,
        twinkleSpeed: 1.4 + (i % 4) * 0.55,
        isSparkle: i % 7 === 0,
      };
    });

    this.planBotNextDrop();
    this.emitHud();
    this.bindEvents();
    this.resizeCanvas();
    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  private handleResize = () => {
    this.resizeCanvas();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.phase !== "playing" || this.config.isSpectator) return;
    if (e.repeat) return;
    if (e.code === "ArrowDown" || e.code === "Enter" || e.code === "Space") {
      e.preventDefault();
      this.triggerRightTap();
    }
  };

  private bindEvents(): void {
    window.addEventListener("resize", this.handleResize);
    window.addEventListener("keydown", this.handleKeyDown);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener("resize", this.handleResize);
    window.removeEventListener("keydown", this.handleKeyDown);
  }

  public updateNames(playerName: string, opponentName: string): void {
    this.config.playerName = playerName;
    this.config.opponentName = opponentName;
    this.rightLane.name = playerName;
    this.leftLane.name = opponentName;
  }

  public restart(skipCountdown = false): void {
    this.leftLane = createInitialLane(
      "left",
      this.config.opponentName,
      "blue"
    );
    this.rightLane = createInitialLane(
      "right",
      this.config.playerName,
      "red"
    );
    this.phase = skipCountdown ? "playing" : "countdown";
    this.countdownTimer = skipCountdown ? 0 : 3.0;
    this.lastCountdownInt = 4;
    this.resultEmitted = false;
    this.posSyncTimer = 0;
    this.planBotNextDrop();
    this.emitHud();
  }

  public handleCanvasPointerDown(): void {
    stackSound.unlock();
    if (this.phase !== "playing" || this.config.isSpectator) return;
    this.triggerRightTap();
  }

  private triggerRightTap(): void {
    if (this.phase !== "playing" || this.rightLane.fallen) return;
    const outcome = dropLaneBlock(this.rightLane);
    if (!outcome) return;
    if (outcome.kind === "perfect") {
      stackSound.playPerfect(outcome.streak, false);
    } else if (outcome.kind === "slice") {
      stackSound.playDrop(outcome.level, false);
    } else {
      stackSound.playFall(false);
    }

    if (this.config.mode === "online") {
      this.config.onLocalOnlineDrop?.({
        level: outcome.level,
        kind: outcome.kind,
        placedX: outcome.placedX,
        placedWidth: outcome.placedWidth,
        score: this.rightLane.score,
        streak: this.rightLane.perfectStreak,
        maxStreak: this.rightLane.maxPerfectStreak,
        fallen: this.rightLane.fallen,
        activeX: this.rightLane.activeX,
        activeWidth: this.rightLane.activeWidth,
        activeDir: this.rightLane.activeDir,
        speed: this.rightLane.speed,
      });
    }

    this.emitHud();
    this.evaluateMatchEnd();
  }

  private triggerLeftTap(): void {
    if (this.phase !== "playing" || this.leftLane.fallen) return;
    const outcome = dropLaneBlock(this.leftLane);
    if (!outcome) return;
    if (outcome.kind === "perfect") {
      stackSound.playPerfect(outcome.streak, this.config.mode === "bot");
    } else if (outcome.kind === "slice") {
      stackSound.playDrop(outcome.level, this.config.mode === "bot");
    } else {
      stackSound.playFall(this.config.mode === "bot");
    }
    if (this.config.mode === "bot" && !this.leftLane.fallen) {
      this.planBotNextDrop();
    }
    this.emitHud();
    this.evaluateMatchEnd();
  }

  /** Apply an authoritative drop event received over room WebSocket (supports live + replay) */
  public applyOnlineDrop(
    side: "left" | "right",
    payload: OnlineLaneDropPayload,
    isReplay: boolean
  ): void {
    const lane = side === "left" ? this.leftLane : this.rightLane;
    if (this.phase === "countdown" && !isReplay) {
      // Opponent dropped -> ensure playing phase is active
      this.phase = "playing";
      this.countdownTimer = 0;
    }
    if (isReplay) {
      this.phase = "playing";
      this.countdownTimer = 0;
    }

    const level = Number(payload.level) || lane.blocks.length;
    if (level < lane.blocks.length) return; // duplicate/stale

    const prevTop = lane.blocks[lane.blocks.length - 1];
    lane.hasTappedOnce = true;

    if (payload.kind === "miss" || payload.fallen) {
      lane.fallen = true;
      lane.perfectStreak = 0;
      lane.score = Number(payload.score) || lane.score;
      lane.maxPerfectStreak = Math.max(
        lane.maxPerfectStreak,
        Number(payload.maxStreak) || 0
      );
      if (!isReplay) {
        stackSound.playFall(side === "left");
        lane.fallingPieces.push({
          x: payload.placedX,
          y: level * BLOCK_H,
          width: payload.placedWidth,
          height: BLOCK_H,
          vx: 45,
          vy: -25,
          angle: 0,
          angVel: 3.2,
          level,
          alpha: 1,
        });
      }
      if (!lane.badges.some((b) => b.kind === "fell")) {
        lane.badges.push({
          text: "طحت",
          kind: "fell",
          x: LANE_W / 2,
          y: level * BLOCK_H + BLOCK_H + 18,
          age: 0,
          duration: 999,
        });
      }
    } else {
      const isPerfect = payload.kind === "perfect";
      lane.blocks.push({
        x: payload.placedX,
        width: payload.placedWidth,
        level,
        perfect: isPerfect,
        flashTimer: !isReplay && isPerfect ? 0.3 : 0,
      });
      lane.score = Number(payload.score) || lane.score;
      lane.perfectStreak = Number(payload.streak) || 0;
      lane.maxPerfectStreak = Math.max(
        lane.maxPerfectStreak,
        Number(payload.maxStreak) || 0
      );

      if (!isReplay) {
        if (isPerfect) {
          stackSound.playPerfect(lane.perfectStreak, side === "left");
          lane.badges.push({
            text: "بالضبط",
            kind: "perfect",
            x: payload.placedX + payload.placedWidth / 2,
            y: level * BLOCK_H + BLOCK_H + 14,
            age: 0,
            duration: 0.78,
          });
        } else {
          stackSound.playDrop(level, side === "left");
          if (prevTop && prevTop.width > payload.placedWidth) {
            const lostLeft = payload.placedX - prevTop.x;
            if (lostLeft > 1.5) {
              lane.fallingPieces.push({
                x: prevTop.x,
                y: level * BLOCK_H,
                width: lostLeft,
                height: BLOCK_H,
                vx: -50,
                vy: -15,
                angle: 0,
                angVel: -3.1,
                level,
                alpha: 1,
              });
            } else {
              const sliceW = prevTop.width - payload.placedWidth;
              lane.fallingPieces.push({
                x: payload.placedX + payload.placedWidth,
                y: level * BLOCK_H,
                width: sliceW,
                height: BLOCK_H,
                vx: 50,
                vy: -15,
                angle: 0,
                angVel: 3.1,
                level,
                alpha: 1,
              });
            }
          }
        }
      }
    }

    lane.activeX = payload.activeX;
    lane.activeWidth = payload.activeWidth;
    lane.activeDir = payload.activeDir;
    lane.speed = payload.speed;

    if (isReplay) {
      const stackTopLevels = Math.max(0, lane.blocks.length - 6);
      lane.cameraY = stackTopLevels * BLOCK_H;
    }

    this.emitHud();
    if (!isReplay) {
      this.evaluateMatchEnd();
    }
  }

  /** Lightweight live sliding position nudge from stream packet */
  public applyOnlinePos(
    side: "left" | "right",
    pos: { activeX: number; activeDir: 1 | -1; speed: number; activeWidth: number }
  ): void {
    const lane = side === "left" ? this.leftLane : this.rightLane;
    if (lane.fallen || lane.withdrawn) return;
    lane.activeDir = pos.activeDir;
    lane.speed = pos.speed;
    lane.activeWidth = pos.activeWidth;
    if (Math.abs(lane.activeX - pos.activeX) > 18) {
      lane.activeX = pos.activeX;
    } else {
      lane.activeX += (pos.activeX - lane.activeX) * 0.45;
    }
  }

  public forceFinish(
    winnerSide: "left" | "right" | "draw",
    withdrawnName?: string
  ): void {
    if (this.resultEmitted) return;
    this.phase = "finished";
    this.resultEmitted = true;
    const isDraw = winnerSide === "draw";
    if (winnerSide === "right" || isDraw) {
      stackSound.playVictory();
    } else {
      stackSound.playDefeat();
    }
    this.emitHud();
    this.render();
    this.callbacks.onMatchEnd({
      winnerId: winnerSide === "right" ? "right" : winnerSide === "left" ? "left" : null,
      winnerName: isDraw
        ? "تعادل"
        : winnerSide === "right"
          ? this.rightLane.name
          : this.leftLane.name,
      winnerTheme: isDraw ? "draw" : winnerSide === "right" ? "red" : "blue",
      winnerIsBot: this.config.mode === "bot" && winnerSide === "left",
      isDraw,
      playerScore: this.rightLane.score,
      opponentScore: this.leftLane.score,
      playerName: this.rightLane.name,
      opponentName: this.leftLane.name,
      playerMaxStreak: this.rightLane.maxPerfectStreak,
      opponentMaxStreak: this.leftLane.maxPerfectStreak,
      withdrawnName,
    });
  }

  public fastForwardBot(): void {
    if (
      this.config.mode !== "bot" ||
      this.phase !== "playing" ||
      !this.rightLane.fallen ||
      this.leftLane.fallen ||
      this.resultEmitted
    ) {
      return;
    }
    stackSound.unlock();
    let safety = 0;
    while (safety < 400) {
      safety += 1;
      this.leftLane.activeX = this.botTargetX;
      const outcome = dropLaneBlock(this.leftLane);
      if (!outcome) break;
      const status = checkMatchEnd(this.leftLane, this.rightLane);
      if (status.finished) break;
      if (!this.leftLane.fallen) {
        this.planBotNextDrop();
      } else {
        break;
      }
    }
    const stackTopLevels = Math.max(0, this.leftLane.blocks.length - 6);
    this.leftLane.cameraY = stackTopLevels * BLOCK_H;
    this.emitHud();
    this.evaluateMatchEnd();
  }

  private planBotNextDrop(): void {
    const prev = this.leftLane.blocks[this.leftLane.blocks.length - 1];
    const diff = this.config.difficulty;

    let perfectChance = 0.18;
    let minErr = 5.4;
    let maxErr = 10.2;

    if (diff === "متوسط") {
      perfectChance = 0.26;
      minErr = 5.2;
      maxErr = 8.8;
    } else if (diff === "صعب") {
      perfectChance = 0.32;
      minErr = 5.3;
      maxErr = 8.1;
    }

    let offset = 0;
    if (Math.random() >= perfectChance) {
      const mag = minErr + Math.random() * (maxErr - minErr);
      offset = Math.random() < 0.5 ? -mag : mag;
    }

    const maxValidX = Math.max(0, LANE_W - this.leftLane.activeWidth);
    this.botTargetX = Math.max(0, Math.min(maxValidX, prev.x + offset));
    this.botElapsedOnBlock = 0;
    this.botMinWait = diff === "سهل" ? 0.62 : diff === "متوسط" ? 0.5 : 0.4;
  }

  private stepBotAi(dt: number): void {
    if (this.config.mode !== "bot") return;
    if (this.phase !== "playing" || this.leftLane.fallen) return;
    this.botElapsedOnBlock += dt;
    if (this.botElapsedOnBlock < this.botMinWait) return;
    const dist = Math.abs(this.leftLane.activeX - this.botTargetX);
    const stepAllowance = Math.max(4, this.leftLane.speed * dt * 1.35);
    if (dist <= stepAllowance) {
      this.leftLane.activeX = this.botTargetX;
      this.triggerLeftTap();
    }
  }

  private evaluateMatchEnd(): void {
    if (this.resultEmitted) return;
    const status = checkMatchEnd(this.leftLane, this.rightLane);
    if (!status.finished || !status.winnerSide) return;
    this.forceFinish(status.winnerSide);
  }

  private resizeCanvas(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(280, Math.floor(rect.width));
    const h = Math.max(400, Math.floor(rect.height));

    if (
      this.canvas.width !== Math.floor(w * dpr) ||
      this.canvas.height !== Math.floor(h * dpr)
    ) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private emitHud(): void {
    this.callbacks.onHud({
      leftScore: this.leftLane.score,
      rightScore: this.rightLane.score,
      leftFallen: this.leftLane.fallen,
      rightFallen: this.rightLane.fallen,
      countdown:
        this.phase === "countdown"
          ? Math.max(1, Math.ceil(this.countdownTimer))
          : null,
      phase: this.phase,
    });
  }

  private loop = (ts: number) => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;

    this.update(dt);
    this.render();

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.elapsedClock += dt;

    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > 1.15) c.x = -0.15;
    }

    if (this.phase === "countdown") {
      this.countdownTimer -= dt;
      const curInt = Math.max(0, Math.ceil(this.countdownTimer));
      if (curInt !== this.lastCountdownInt && curInt > 0) {
        this.lastCountdownInt = curInt;
        stackSound.playCountdownTick(false);
        this.emitHud();
      }
      if (this.countdownTimer <= 0) {
        this.phase = "playing";
        stackSound.playCountdownTick(true);
        this.emitHud();
      }
      return;
    }

    if (this.phase === "playing") {
      stepLaneMovement(this.leftLane, dt);
      stepLaneMovement(this.rightLane, dt);
      this.stepBotAi(dt);

      if (
        this.config.mode === "online" &&
        !this.config.isSpectator &&
        !this.rightLane.fallen
      ) {
        this.posSyncTimer += dt;
        if (this.posSyncTimer >= 0.22) {
          this.posSyncTimer = 0;
          this.config.onLocalOnlinePos?.({
            activeX: this.rightLane.activeX,
            activeDir: this.rightLane.activeDir,
            speed: this.rightLane.speed,
            activeWidth: this.rightLane.activeWidth,
          });
        }
      }
    } else {
      stepLaneMovement(this.leftLane, dt);
      stepLaneMovement(this.rightLane, dt);
    }
  }

  private render(): void {
    const ctx = this.ctx;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.width / dpr;
    const h = this.canvas.height / dpr;
    const halfW = w / 2;
    const scale = halfW / LANE_W;

    const isDimmed = this.phase === "countdown";
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    if (isDimmed) {
      skyGrad.addColorStop(0, "#060a17");
      skyGrad.addColorStop(0.55, "#0f172a");
      skyGrad.addColorStop(1, "#17233f");
    } else {
      skyGrad.addColorStop(0, "#090f24");
      skyGrad.addColorStop(0.55, "#162244");
      skyGrad.addColorStop(1, "#243661");
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    this.drawStarsAndMoon(ctx, w, h, scale, isDimmed);
    this.drawClouds(ctx, w, h, scale, isDimmed);

    this.renderLane(ctx, this.leftLane, 0, halfW, h, scale, this.rightLane);
    this.renderLane(ctx, this.rightLane, halfW, halfW, h, scale, this.leftLane);

    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.fillRect(halfW - 2.5, 0, 5, h);
    ctx.fillStyle = "#050811";
    ctx.fillRect(halfW - 1.5, 0, 3, h);

    this.drawOutlinedScore(ctx, String(this.leftLane.score), halfW * 0.5, 58);
    this.drawOutlinedScore(ctx, String(this.rightLane.score), halfW * 1.5, 58);

    if (
      !this.config.isSpectator &&
      !this.rightLane.hasTappedOnce &&
      this.phase !== "finished"
    ) {
      this.drawTapHintBubble(ctx, halfW * 1.5, h * 0.48, scale);
    }

    if (this.phase === "countdown") {
      const countNum = Math.max(1, Math.ceil(this.countdownTimer));
      const frac = this.countdownTimer - Math.floor(this.countdownTimer);
      const pop = 1 + Math.max(0, frac - 0.65) * 0.45;
      ctx.save();
      ctx.translate(w / 2, h * 0.44);
      ctx.scale(pop, pop);
      ctx.font = '900 84px "Cairo", "Tajawal", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = 10;
      ctx.strokeStyle = "#111111";
      ctx.strokeText(String(countNum), 0, 0);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(String(countNum), 0, 0);
      ctx.restore();
    }
  }

  private drawStarsAndMoon(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    scale: number,
    isDimmed: boolean
  ): void {
    ctx.save();
    const dimFactor = isDimmed ? 0.65 : 1;

    for (const s of this.stars) {
      const twinkle =
        0.45 + 0.55 * Math.sin(this.elapsedClock * s.twinkleSpeed + s.phase);
      const alpha = (0.35 + twinkle * 0.6) * dimFactor;
      const sx = s.x * w;
      const sy = s.y * h;

      ctx.fillStyle = `rgba(254, 249, 195, ${alpha.toFixed(2)})`;
      if (s.isSparkle) {
        const r = s.radius * 2.3;
        ctx.beginPath();
        ctx.moveTo(sx, sy - r);
        ctx.quadraticCurveTo(sx, sy, sx + r, sy);
        ctx.quadraticCurveTo(sx, sy, sx, sy + r);
        ctx.quadraticCurveTo(sx, sy, sx - r, sy);
        ctx.quadraticCurveTo(sx, sy, sx, sy - r);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const moonX = w * 0.14;
    const moonY = Math.max(108, h * 0.14);
    const moonR = 19 * Math.min(1.15, Math.max(0.85, scale));

    const halo = ctx.createRadialGradient(
      moonX,
      moonY,
      moonR * 0.4,
      moonX,
      moonY,
      moonR * 2.6
    );
    halo.addColorStop(
      0,
      `rgba(255, 255, 255, ${(0.28 * dimFactor).toFixed(2)})`
    );
    halo.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.globalAlpha = dimFactor;
    ctx.translate(moonX, moonY);
    ctx.beginPath();
    ctx.arc(0, 0, moonR, 0, Math.PI * 2);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();

    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.arc(-moonR * 0.34, -moonR * 0.22, moonR * 0.21, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(moonR * 0.34, moonR * 0.22, moonR * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(moonR * 0.18, -moonR * 0.44, moonR * 0.13, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 2;
    ctx.strokeStyle = "#111111";
    ctx.beginPath();
    ctx.arc(0, 0, moonR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  private drawClouds(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    scale: number,
    isDimmed: boolean
  ): void {
    ctx.save();
    ctx.fillStyle = isDimmed
      ? "rgba(148, 179, 224, 0.10)"
      : "rgba(148, 179, 224, 0.17)";

    for (const c of this.clouds) {
      const cx = c.x * w;
      const cy = c.y * h;
      const r = 18 * c.scale * scale;

      ctx.beginPath();
      ctx.arc(cx - r * 0.9, cy + r * 0.25, r * 0.72, 0, Math.PI * 2);
      ctx.arc(cx, cy - r * 0.12, r * 1.02, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.95, cy + r * 0.22, r * 0.78, 0, Math.PI * 2);
      ctx.roundRect(
        cx - r * 1.45,
        cy + r * 0.1,
        r * 2.95,
        r * 0.88,
        r * 0.44
      );
      ctx.fill();
    }
    ctx.restore();
  }

  private renderLane(
    ctx: CanvasRenderingContext2D,
    lane: LaneRuntime,
    offsetX: number,
    lanePixelW: number,
    h: number,
    scale: number,
    otherLane: LaneRuntime
  ): void {
    ctx.save();
    ctx.beginPath();
    ctx.rect(offsetX, 0, lanePixelW, h);
    ctx.clip();

    const baseScreenY = h - 134 * scale + lane.cameraY * scale;

    this.drawPedestal(ctx, offsetX, baseScreenY, scale);

    for (let i = 1; i < lane.blocks.length; i++) {
      const b = lane.blocks[i];
      const screenX = offsetX + b.x * scale;
      const screenY = baseScreenY - b.level * BLOCK_H * scale;
      const bw = b.width * scale;
      const bh = BLOCK_H * scale;

      if (screenY > h + 40 || screenY + bh < -40) continue;

      this.drawCartoonBlock(
        ctx,
        screenX,
        screenY,
        bw,
        bh,
        lane.theme,
        b.level,
        b.flashTimer
      );
    }

    if (!lane.fallen && !lane.withdrawn) {
      const topLevel = lane.blocks.length;
      const activeScreenX = offsetX + lane.activeX * scale;
      const activeScreenY = baseScreenY - topLevel * BLOCK_H * scale;
      const bw = lane.activeWidth * scale;
      const bh = BLOCK_H * scale;

      this.drawCartoonBlock(
        ctx,
        activeScreenX,
        activeScreenY,
        bw,
        bh,
        lane.theme,
        topLevel,
        0
      );
    }

    for (const p of lane.fallingPieces) {
      const cx = offsetX + (p.x + p.width / 2) * scale;
      const cy = baseScreenY - (p.y - BLOCK_H / 2) * scale;
      const bw = p.width * scale;
      const bh = p.height * scale;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(p.angle);
      this.drawCartoonBlock(ctx, -bw / 2, -bh / 2, bw, bh, lane.theme, p.level, 0);
      ctx.restore();
    }

    if (lane.fallen) {
      ctx.fillStyle = "rgba(10, 18, 30, 0.34)";
      ctx.fillRect(offsetX, 0, lanePixelW, h);
    }

    for (const badge of lane.badges) {
      const bx = offsetX + badge.x * scale;
      const clampedBx = Math.max(
        offsetX + 46 * scale,
        Math.min(offsetX + lanePixelW - 46 * scale, bx)
      );
      let by = baseScreenY - badge.y * scale;
      if (badge.kind === "perfect") {
        const progress = Math.min(1, badge.age / badge.duration);
        by -= progress * 26 * scale;
        const popScale =
          badge.age < 0.14
            ? 0.65 + (badge.age / 0.14) * 0.45
            : 1.1 - Math.min(0.1, (badge.age - 0.14) * 0.4);
        const alpha = progress > 0.72 ? (1 - progress) / 0.28 : 1;
        this.drawComicBadge(
          ctx,
          badge.text,
          clampedBx,
          Math.max(96, by),
          "#2563eb",
          "#ffffff",
          popScale,
          alpha,
          scale
        );
      } else {
        const popScale =
          badge.age < 0.16 ? 0.7 + (badge.age / 0.16) * 0.35 : 1.0;
        this.drawComicBadge(
          ctx,
          badge.text,
          offsetX + lanePixelW / 2,
          Math.max(120, Math.min(h * 0.5, by)),
          "#ffffff",
          "#111111",
          popScale,
          1,
          scale
        );
      }
    }

    if (
      lane.fallen &&
      !otherLane.fallen &&
      otherLane.score <= lane.score &&
      this.phase === "playing"
    ) {
      this.drawWaitingBanner(
        ctx,
        offsetX + lanePixelW / 2,
        Math.min(
          h * 0.63,
          Math.max(
            h * 0.48,
            baseScreenY - lane.blocks.length * BLOCK_H * scale + 56 * scale
          )
        ),
        lanePixelW - 22,
        `ننتظر ${otherLane.name} يعدي ${lane.score}`,
        scale
      );
    }

    ctx.restore();
  }

  private drawPedestal(
    ctx: CanvasRenderingContext2D,
    offsetX: number,
    topSurfaceY: number,
    scale: number
  ): void {
    const centerX = offsetX + (LANE_W / 2) * scale;
    const deckW = (INITIAL_BLOCK_W + 24) * scale;
    const deckH = 22 * scale;
    const baseW = (INITIAL_BLOCK_W + 8) * scale;
    const baseH = 34 * scale;

    ctx.save();
    ctx.fillStyle = "#cbd5e1";
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = Math.max(2, 2.5 * scale);
    ctx.beginPath();
    ctx.roundRect(
      centerX - baseW / 2,
      topSurfaceY + deckH - 3 * scale,
      baseW,
      baseH,
      6 * scale
    );
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.roundRect(centerX - deckW / 2, topSurfaceY, deckW, deckH, 7 * scale);
    ctx.fill();

    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.roundRect(
      centerX - deckW / 2 + 3 * scale,
      topSurfaceY + 2 * scale,
      deckW - 6 * scale,
      7 * scale,
      4 * scale
    );
    ctx.fill();

    ctx.beginPath();
    ctx.roundRect(centerX - deckW / 2, topSurfaceY, deckW, deckH, 7 * scale);
    ctx.stroke();
    ctx.restore();
  }

  private drawCartoonBlock(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    theme: "blue" | "red",
    level: number,
    flashTimer: number
  ): void {
    const isAlt = level % 2 === 1;
    let main = "#f2706b";
    let topHi = "#fa9f9b";
    let botSh = "#cf4c47";

    if (theme === "blue") {
      if (isAlt) {
        main = "#1e76a8";
        topHi = "#439fd4";
        botSh = "#13547a";
      } else {
        main = "#2992cc";
        topHi = "#5ab9ed";
        botSh = "#1b6f9e";
      }
    } else if (isAlt) {
      main = "#df5954";
      topHi = "#f2837f";
      botSh = "#b83b37";
    }

    const r = Math.min(3.5, w * 0.25, h * 0.25);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = main;
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = topHi;
    ctx.fillRect(x, y, w, Math.max(2.5, h * 0.22));
    ctx.fillStyle = botSh;
    ctx.fillRect(x, y + h - Math.max(3, h * 0.24), w, Math.max(3, h * 0.24));
    ctx.restore();

    ctx.lineWidth = 2.4;
    ctx.strokeStyle = "#111111";
    ctx.stroke();

    if (flashTimer > 0) {
      const alpha = Math.min(1, flashTimer / 0.3);
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.roundRect(x - 1, y - 1, w + 2, h + 2, r + 1);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawComicBadge(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    bgColor: string,
    textColor: string,
    popScale: number,
    alpha: number,
    scale: number
  ): void {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(x, y);
    ctx.rotate(-0.11);
    ctx.scale(popScale, popScale);

    ctx.font = `900 ${Math.round(16 * scale)}px "Cairo", "Tajawal", sans-serif`;
    ctx.direction = "rtl";
    const textW = ctx.measureText(text).width;
    const padX = 14 * scale;
    const boxW = Math.max(66 * scale, textW + padX * 2);
    const boxH = 30 * scale;

    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2 + 3 * scale, boxW, boxH, 8 * scale);
    ctx.fill();

    ctx.fillStyle = bgColor;
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = Math.max(2, 2.4 * scale);
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 8 * scale);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 0, 1 * scale);
    ctx.restore();
  }

  private drawWaitingBanner(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    maxW: number,
    text: string,
    scale: number
  ): void {
    ctx.save();
    ctx.font = `800 ${Math.round(13 * scale)}px "Cairo", "Tajawal", sans-serif`;
    ctx.direction = "rtl";
    const boxW = Math.min(maxW, Math.max(132 * scale, maxW));
    const boxH = 54 * scale;

    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.roundRect(
      centerX - boxW / 2,
      centerY - boxH / 2 + 3 * scale,
      boxW,
      boxH,
      11 * scale
    );
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = Math.max(2, 2.4 * scale);
    ctx.beginPath();
    ctx.roundRect(centerX - boxW / 2, centerY - boxH / 2, boxW, boxH, 11 * scale);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#111111";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const words = text.split(" ");
    if (words.length >= 3 && ctx.measureText(text).width > boxW - 18) {
      const mid = Math.ceil(words.length / 2);
      const line1 = words.slice(0, mid).join(" ");
      const line2 = words.slice(mid).join(" ");
      ctx.fillText(line1, centerX, centerY - 9 * scale, boxW - 16);
      ctx.fillText(line2, centerX, centerY + 10 * scale, boxW - 16);
    } else {
      ctx.fillText(text, centerX, centerY + 1, boxW - 16);
    }
    ctx.restore();
  }

  private drawTapHintBubble(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    scale: number
  ): void {
    const text = "اضغط في أي مكان";
    ctx.save();
    ctx.font = `800 ${Math.round(14 * scale)}px "Cairo", "Tajawal", sans-serif`;
    ctx.direction = "rtl";
    const tw = ctx.measureText(text).width;
    const boxW = tw + 28 * scale;
    const boxH = 38 * scale;

    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath();
    ctx.roundRect(
      centerX - boxW / 2,
      centerY - boxH / 2 + 3 * scale,
      boxW,
      boxH,
      19 * scale
    );
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = Math.max(2, 2.4 * scale);
    ctx.beginPath();
    ctx.roundRect(centerX - boxW / 2, centerY - boxH / 2, boxW, boxH, 19 * scale);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#111111";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, centerX, centerY + 1);
    ctx.restore();
  }

  private drawOutlinedScore(
    ctx: CanvasRenderingContext2D,
    scoreStr: string,
    x: number,
    y: number
  ): void {
    ctx.save();
    ctx.font = '900 48px "Cairo", "Tajawal", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#111111";
    ctx.strokeText(scoreStr, x, y);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(scoreStr, x, y);
    ctx.restore();
  }
}

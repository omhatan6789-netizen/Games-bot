import type { PoolBall, PoolSpin } from "./game/poolPhysics";

export type OnlineStreamPacket =
  | {
      type: "pool_aim";
      remoteAim: {
        angle: number;
        powerNorm: number;
        spin: PoolSpin;
      } | null;
    }
  | { type: "pool_cue_pos"; x: number; y: number }
  | { type: "pool_balls"; balls: PoolBall[]; shotSeq?: number; simTick?: number };

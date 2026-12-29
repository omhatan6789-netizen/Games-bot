import { createContext, useContext } from "react";

export type SurrenderStage = "none" | "early" | "mid" | "late";

export interface GameRewardContextValue {
  awardMatchResult: (
    outcome: "win" | "loss" | "draw",
    surrenderStage?: SurrenderStage
  ) => number;
  /** Optional custom profile background uploaded by the player in Account tab. */
  customBanner?: string | null;
}

export const GameRewardContext = createContext<GameRewardContextValue>({
  awardMatchResult: () => 0,
  customBanner: null,
});

export function useGameReward() {
  return useContext(GameRewardContext);
}

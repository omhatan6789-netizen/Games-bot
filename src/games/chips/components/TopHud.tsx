import React from "react";
import { Heart, Volume2, VolumeX } from "lucide-react";
import { useGameReward } from "../../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../../miniapp/PlayerAvatar";
import { PlayerBannerBg } from "../../../miniapp/PlayerBannerBg";
import {
  DIFFICULTY_META,
  MAX_HEARTS,
  type Difficulty,
  type GameMode,
} from "../types/game";

interface TopHudProps {
  mode: GameMode;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  opponentName: string;
  opponentAvatar?: string | null;
  opponentFrameId?: string | null;
  playerHearts: number;
  opponentHearts: number;
  difficulty: Difficulty;
  isMuted: boolean;
  onToggleMute: () => void;
}

const HeartsRow: React.FC<{ count: number }> = ({ count }) => (
  <div
    className="flex items-center gap-0.5"
    aria-label={`القلوب المتبقية ${count} من ${MAX_HEARTS}`}
  >
    {Array.from({ length: MAX_HEARTS }).map((_, idx) => {
      const alive = idx < count;
      return (
        <Heart
          key={idx}
          className={`h-3.5 w-3.5 sm:h-4 sm:w-4 transition-all duration-300 ${
            alive
              ? "scale-100 fill-rose-500 text-rose-400 drop-shadow-[0_1px_2px_rgba(225,29,72,0.5)]"
              : "scale-90 fill-[#24150a]/70 text-[#8b6b4a]/45 opacity-70"
          }`}
        />
      );
    })}
  </div>
);

export const TopHud: React.FC<TopHudProps> = ({
  mode,
  playerName,
  playerAvatar,
  playerFrameId,
  opponentName,
  opponentAvatar,
  opponentFrameId,
  playerHearts,
  opponentHearts,
  difficulty,
  isMuted,
  onToggleMute,
}) => {
  const { customBanner } = useGameReward();
  const online = useOnlineMatch();
  const myBanner = online.isSpectator
    ? online.me?.bannerUrl || null
    : (online.isOnline ? online.me?.bannerUrl : null) || customBanner;
  const oppBanner = online.isOnline ? online.opponent?.bannerUrl || null : null;
  const displayName = playerName.trim() || "أنت";
  const displayOpponent = opponentName.trim() || "𝒍𝒐𝒌𝒊";

  return (
    <header className="z-20 mx-auto flex w-full max-w-[440px] shrink-0 items-center justify-between gap-1.5 pt-0.5">
      {/* Player card with optional uploaded background */}
      <div className="relative flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden rounded-2xl border border-[#c99c62]/55 bg-[#2f1e12]/92 px-2 py-1.5 shadow-lg backdrop-blur-md">
        <PlayerBannerBg src={myBanner} className="opacity-100" overlayClassName="bg-[#1a0f08]/58" />
        <PlayerAvatar
          name={displayName}
          photoUrl={playerAvatar}
          frameId={playerFrameId}
          size="xs"
          className="relative z-10 !h-8 !w-8 shrink-0"
        />
        <div className="relative z-10 flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
          <span className="truncate text-[11px] font-extrabold text-[#f6ead7] drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)] sm:text-xs">
            {displayName}
          </span>
          <HeartsRow count={playerHearts} />
        </div>
      </div>

      {/* Center: Compact mute toggle */}
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={isMuted ? "تشغيل الصوت" : "كتم الصوت"}
        title={isMuted ? "تشغيل الصوت" : "كتم الصوت"}
        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#c99c62]/45 bg-[#2f1e12]/92 text-[#f2d4a3] shadow-md transition hover:bg-[#462c1a] active:scale-95"
      >
        {isMuted ? (
          <VolumeX className="h-3.5 w-3.5 text-[#eb7f70]" />
        ) : (
          <Volume2 className="h-3.5 w-3.5 text-[#f2d4a3]" />
        )}
      </button>

      {/* Opponent/Bot card */}
      <div className="relative flex min-w-0 flex-1 items-center justify-end gap-1.5 overflow-hidden rounded-2xl border border-[#d4503f]/55 bg-[#2f1e12]/92 px-2 py-1.5 shadow-lg backdrop-blur-md">
        <PlayerBannerBg src={oppBanner} className="opacity-100" overlayClassName="bg-[#1a0f08]/58" />
        <div className="relative z-10 flex min-w-0 flex-1 flex-col items-end gap-0.5 leading-tight">
          <div className="flex max-w-full items-center gap-1 overflow-hidden">
            <span className="truncate text-[11px] font-extrabold text-[#f6ead7] drop-shadow-[0_1px_3px_rgba(0,0,0,0.7)] sm:text-xs">
              {displayOpponent}
            </span>
            {mode === "bot" && (
              <span className="shrink-0 rounded-full bg-[#d4503f]/25 px-1.5 py-[1px] text-[9px] font-extrabold text-[#f3aaa0]">
                {DIFFICULTY_META[difficulty].label}
              </span>
            )}
          </div>
          <HeartsRow count={opponentHearts} />
        </div>
        <PlayerAvatar
          name={displayOpponent}
          photoUrl={opponentAvatar}
          frameId={opponentFrameId}
          isBot={mode === "bot"}
          size="xs"
          className="relative z-10 !h-8 !w-8 shrink-0"
        />
      </div>
    </header>
  );
};

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Coins } from "lucide-react";
import { useGameReward, type SurrenderStage } from "./GameRewardContext";
import { useOnlineMatch } from "./OnlineMatchContext";
import { PlayerAvatar } from "./PlayerAvatar";

export type EndOutcome = "win" | "loss" | "draw";

interface GameEndScreenProps {
  outcome: EndOutcome;
  reason: string;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName: string;
  botAvatar?: string | null;
  botFrameId?: string | null;
  /** Optional score pill displayed softly beneath the reason (e.g. "10 - 6"). */
  scoreText?: string;
  /** Optional floating top preview (for canvas games that don't shrink inline). */
  preview?: ReactNode;
  onRematch: () => void;
  onExit: () => void;
  /** Set true when the parent game itself already floats its live board to the upper half. */
  hasLiveShrunkBoard?: boolean;
  /** Surrender timing: early/mid surrender awards 0 points; late-game surrender awards +8 to winner. */
  surrenderStage?: SurrenderStage;
}

/**
 * Shared floating-board wooden end-of-match screen used across every game in loki,
 * matching the reference video (shrunk board/preview at top, bold title + reason +
 * side-by-side Telegram avatars + twin gold/dark buttons below on open walnut wood).
 */
export function GameEndScreen({
  outcome,
  reason,
  playerName,
  playerAvatar,
  playerFrameId,
  botName,
  botAvatar,
  botFrameId = null,
  scoreText,
  preview,
  onRematch,
  onExit,
  hasLiveShrunkBoard = false,
  surrenderStage = "none",
}: GameEndScreenProps) {
  const { awardMatchResult } = useGameReward();
  const online = useOnlineMatch();
  const awardedRef = useRef(false);
  const [earnedCoins, setEarnedCoins] = useState(0);

  const effectiveBotAvatar = online.isOnline ? online.opponent?.photoUrl || botAvatar : botAvatar;
  const effectiveBotFrameId = online.isOnline ? online.opponent?.frameId || botFrameId : botFrameId;
  const myRematchReady = Boolean(online.isOnline && online.me?.rematchReady);
  const oppRematchReady = Boolean(online.isOnline && online.opponent?.rematchReady);

  const inferredStage: SurrenderStage =
    surrenderStage !== "none"
      ? surrenderStage
      : /استسلام|انسحاب/.test(reason)
        ? "early"
        : "none";

  useEffect(() => {
    if (awardedRef.current) return;
    awardedRef.current = true;
    const earned = awardMatchResult(outcome, inferredStage);
    if (earned > 0) setEarnedCoins(earned);
  }, [awardMatchResult, outcome, inferredStage]);

  const handleRematch = () => {
    if (online.isOnline) {
      online.requestRematch();
      return;
    }
    awardedRef.current = false;
    setEarnedCoins(0);
    onRematch();
  };

  const rematchLabel = online.isOnline
    ? myRematchReady
      ? "بانتظار خصمك..."
      : oppRematchReady
        ? "وافق على الإعادة!"
        : "العب مرة اخرى"
    : "العب مرة اخرى";

  const headline =
    outcome === "win" ? "فزت" : outcome === "loss" ? "خسرت" : "تعادل";

  const rewardBadge =
    earnedCoins > 0 ? (
      <div className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-[#f5c86b]/50 bg-[#3a260e]/85 px-3.5 py-1 text-xs font-black text-[#ffe191] shadow-sm tabular-nums">
        <Coins className="h-3.5 w-3.5 text-[#ffd25f]" />
        <span>+{earnedCoins} نقاط</span>
      </div>
    ) : inferredStage === "early" || inferredStage === "mid" ? (
      <p className="mt-1 text-[11px] font-bold text-[#c9b194]">
        بدون نقاط (استسلام مبكر)
      </p>
    ) : null;

  const rematchHint =
    online.isOnline && oppRematchReady && !myRematchReady ? (
      <p className="mt-1 text-xs font-extrabold text-[#ffe191]">
        {botName} يريد إعادة المباراة!
      </p>
    ) : null;

  const winnerAvatar =
    outcome === "win"
      ? playerAvatar
      : outcome === "loss"
        ? effectiveBotAvatar
        : null;

  const avatarBackdrop = winnerAvatar ? (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <img
        src={winnerAvatar}
        alt=""
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover object-center opacity-32"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(18,10,6,0.42) 0%, rgba(18,10,6,0.34) 45%, rgba(14,8,5,0.78) 100%)",
        }}
      />
    </div>
  ) : null;

  if (hasLiveShrunkBoard) {
    return (
      <>
        {winnerAvatar && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[1] overflow-hidden"
          >
            <img
              src={winnerAvatar}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center opacity-38"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(18,10,6,0.36) 0%, rgba(18,10,6,0.28) 44%, rgba(14,8,5,0.76) 100%)",
              }}
            />
          </div>
        )}
        <div
          className="animate-screen-in fixed inset-x-0 bottom-0 top-[46%] z-40 flex flex-col items-center justify-between overflow-hidden px-4 pb-6 pt-3 text-center"
          dir="rtl"
          style={{
            background:
              "linear-gradient(180deg, rgba(16,9,5,0) 0%, rgba(16,9,5,0.46) 28%, rgba(14,8,4,0.78) 100%)",
          }}
        >
          <div className="relative z-10 space-y-1">
          <h2 className="text-[42px] font-black leading-none text-[#f6e8d4] drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
            {headline}
          </h2>
          <p className="text-[15px] font-bold text-[#efe0ca] drop-shadow-[0_1px_6px_rgba(0,0,0,0.65)]">{reason}</p>
          {scoreText && (
            <p className="text-sm font-black tracking-wide text-[#f0ca82] tabular-nums drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
              {scoreText}
            </p>
          )}
          {rewardBadge}
          {rematchHint}
        </div>

        {/* Clean side-by-side Telegram avatars (left: opponent, right: player) */}
        <div
          className="relative z-10 flex w-full max-w-[300px] items-start justify-around gap-6 py-2"
          dir="ltr"
        >
          <div className="flex flex-col items-center gap-2">
            <div className="rounded-full bg-[#1a0f08]/65 p-1 shadow-[0_8px_24px_rgba(0,0,0,0.5)] backdrop-blur-xs">
              <PlayerAvatar
                name={botName}
                photoUrl={effectiveBotAvatar}
                frameId={effectiveBotFrameId}
                isBot={!online.isOnline}
                size="lg"
                className={
                  outcome === "loss"
                    ? "ring-2 ring-[#d7ab71] shadow-[0_0_22px_rgba(215,171,113,0.45)]"
                    : "ring-1 ring-[#69482f]"
                }
              />
            </div>
            <span className="max-w-[116px] truncate rounded-full bg-[#1a0f08]/60 px-2.5 py-0.5 text-sm font-extrabold text-[#f2e2cb] drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)]">
              {botName}
            </span>
          </div>

          <div className="flex flex-col items-center gap-2">
            <div className="rounded-full bg-[#1a0f08]/65 p-1 shadow-[0_8px_24px_rgba(0,0,0,0.5)] backdrop-blur-xs">
              <PlayerAvatar
                name={playerName || "انت"}
                photoUrl={playerAvatar}
                frameId={playerFrameId}
                size="lg"
                className={
                  outcome === "win"
                    ? "ring-2 ring-[#d7ab71] shadow-[0_0_22px_rgba(215,171,113,0.45)]"
                    : "ring-1 ring-[#69482f]"
                }
              />
            </div>
            <span className="max-w-[116px] truncate rounded-full bg-[#1a0f08]/60 px-2.5 py-0.5 text-sm font-extrabold text-[#f2e2cb] drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)]">
              {playerName || "انت"}
            </span>
          </div>
        </div>

        {/* Bottom twin buttons: left dark (اغلاق), right golden oak (العب مرة اخرى) */}
        <div className="relative z-10 grid w-full max-w-[460px] grid-cols-2 gap-3" dir="ltr">
          <button
            type="button"
            onClick={onExit}
            className="loki-wood-btn-dark h-[52px] cursor-pointer rounded-[14px] text-[15px] font-black transition active:scale-95"
          >
            اغلاق
          </button>
          <button
            type="button"
            disabled={myRematchReady}
            onClick={handleRematch}
            className="loki-wood-btn-gold h-[52px] cursor-pointer rounded-[14px] text-[15px] font-black transition disabled:opacity-65 active:scale-95"
          >
            {rematchLabel}
          </button>
        </div>
        </div>
      </>
    );
  }

  return (
    <div
      className="loki-wood-bg animate-screen-in fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden px-4 pb-6 pt-8 text-center text-[#f6ead7]"
      dir="rtl"
    >
      {avatarBackdrop}

      {/* Floating shrunk wooden-framed real final snapshot at top */}
      <div className="relative z-10 flex w-full flex-1 items-center justify-center pb-3">
        {preview && (
          <div className="loki-wood-board-frame max-h-[42vh] w-fit max-w-[min(82%,320px)] overflow-hidden rounded-[18px] p-1.5 shadow-[0_28px_64px_rgba(0,0,0,0.72)] transition-transform duration-500">
            <div className="overflow-hidden rounded-[12px]">{preview}</div>
          </div>
        )}
      </div>

      {/* Title, reason, avatars, twin buttons */}
      <div className="relative z-10 flex w-full max-w-[460px] flex-col items-center gap-6">
        <div className="space-y-1">
          <h2 className="text-[42px] font-black leading-none text-[#f6e8d4] drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)]">
            {headline}
          </h2>
          <p className="text-[15px] font-bold text-[#efe0ca] drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)]">{reason}</p>
          {scoreText && (
            <p className="text-sm font-black tracking-wide text-[#f0ca82] tabular-nums drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
              {scoreText}
            </p>
          )}
          {rewardBadge}
          {rematchHint}
        </div>

        <div
          className="flex w-full max-w-[300px] items-start justify-around gap-6"
          dir="ltr"
        >
          <div className="flex flex-col items-center gap-2">
            <PlayerAvatar
              name={botName}
              photoUrl={effectiveBotAvatar}
              frameId={effectiveBotFrameId}
              isBot={!online.isOnline}
              size="lg"
              className={
                outcome === "loss"
                  ? "ring-2 ring-[#d7ab71] shadow-[0_0_22px_rgba(215,171,113,0.38)]"
                  : "ring-1 ring-[#69482f]"
              }
            />
            <span className="max-w-[116px] truncate text-sm font-extrabold text-[#f2e2cb] drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]">
              {botName}
            </span>
          </div>

          <div className="flex flex-col items-center gap-2">
            <PlayerAvatar
              name={playerName || "انت"}
              photoUrl={playerAvatar}
              frameId={playerFrameId}
              size="lg"
              className={
                outcome === "win"
                  ? "ring-2 ring-[#d7ab71] shadow-[0_0_22px_rgba(215,171,113,0.38)]"
                  : "ring-1 ring-[#69482f]"
              }
            />
            <span className="max-w-[116px] truncate text-sm font-extrabold text-[#f2e2cb] drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]">
              {playerName || "انت"}
            </span>
          </div>
        </div>

        <div className="grid w-full grid-cols-2 gap-3" dir="ltr">
          <button
            type="button"
            onClick={onExit}
            className="loki-wood-btn-dark h-[52px] cursor-pointer rounded-[14px] text-[15px] font-black transition active:scale-95"
          >
            اغلاق
          </button>
          <button
            type="button"
            disabled={myRematchReady}
            onClick={handleRematch}
            className="loki-wood-btn-gold h-[52px] cursor-pointer rounded-[14px] text-[15px] font-black transition disabled:opacity-65 active:scale-95"
          >
            {rematchLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

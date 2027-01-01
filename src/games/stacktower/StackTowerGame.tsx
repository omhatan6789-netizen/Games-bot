import { useCallback, useEffect, useRef, useState } from "react";
import { Flag, Volume2, VolumeX } from "lucide-react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useGameReward } from "../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../miniapp/PlayerAvatar";
import { PlayerBannerBg } from "../../miniapp/PlayerBannerBg";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";
import { StackDuelEngine, type StackHudState } from "./stackEngine";
import { stackSound } from "./stackSound";
import type {
  DifficultyLevel,
  OnlineLaneDropPayload,
  StackMatchResult,
} from "./stackTypes";

interface StackTowerGameProps {
  difficulty: DifficultyLevel;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName?: string;
  botAvatar?: string | null;
  onExit: () => void;
}

export function StackTowerGame({
  difficulty,
  playerName,
  playerAvatar,
  playerFrameId,
  botName = "𝒍𝒐𝒌𝒊",
  botAvatar,
  onExit,
}: StackTowerGameProps) {
  const { customBanner } = useGameReward();
  const online = useOnlineMatch();
  const isOnline = online.isOnline;

  const oppName = isOnline ? online.opponent?.name || botName : botName;
  const oppAvatar = isOnline ? online.opponent?.photoUrl || botAvatar : botAvatar;
  const oppFrameId = isOnline ? online.opponent?.frameId || null : null;
  const oppBanner = isOnline ? online.opponent?.bannerUrl || null : null;
  const myBanner = online.isSpectator
    ? online.me?.bannerUrl || null
    : (isOnline ? online.me?.bannerUrl : null) || customBanner;

  const displayMyName = playerName?.trim() || "أنت";

  const [muted, setMuted] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [surrenderStage, setSurrenderStage] = useState<"none" | "early" | "mid" | "late">("none");
  const [hud, setHud] = useState<StackHudState>({
    leftScore: 0,
    rightScore: 0,
    leftFallen: false,
    rightFallen: false,
    countdown: 3,
    phase: "countdown",
  });
  const [matchResult, setMatchResult] = useState<StackMatchResult | null>(null);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<StackDuelEngine | null>(null);
  const finishSentRef = useRef(false);

  // Keep latest player names inside engine without remounting canvas
  useEffect(() => {
    engineRef.current?.updateNames(displayMyName, oppName);
  }, [displayMyName, oppName]);

  const handleMatchEnd = useCallback(
    (res: StackMatchResult) => {
      try {
        if (canvasRef.current) {
          setSnapshotUrl(canvasRef.current.toDataURL("image/jpeg", 0.88));
        }
      } catch {
        setSnapshotUrl(null);
      }
      setMatchResult(res);
      if (isOnline && !online.isSpectator && !finishSentRef.current) {
        finishSentRef.current = true;
        const winnerSlot = res.isDraw
          ? "draw"
          : res.winnerTheme === "red"
            ? online.mySlot
            : online.mySlot === 0
              ? 1
              : 0;
        online.sendFinish(
          winnerSlot,
          res.isDraw ? "تعادل" : `${res.playerScore} - ${res.opponentScore}`
        );
      }
    },
    [isOnline, online]
  );

  // Mount & clean up exact Stack Duel Canvas engine
  useEffect(() => {
    if (!canvasRef.current) return;
    finishSentRef.current = false;
    setSnapshotUrl(null);

    const engine = new StackDuelEngine(
      canvasRef.current,
      {
        mode: isOnline ? "online" : "bot",
        difficulty,
        playerName: displayMyName,
        opponentName: oppName,
        isSpectator: online.isSpectator,
        onLocalOnlineDrop: isOnline
          ? (payload) => {
              online.sendMove("lane_drop", payload);
            }
          : undefined,
        onLocalOnlinePos: isOnline
          ? (pos) => {
              online.sendStream("lane_pos", pos);
            }
          : undefined,
      },
      {
        onHud: (next) => setHud(next),
        onMatchEnd: handleMatchEnd,
      }
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Intentionally only recreate when mode/difficulty/spectator changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, difficulty, online.isSpectator]);

  // Subscribe to online room WebSocket events & live sliding streams (supports mid-game rejoin!)
  useEffect(() => {
    if (!isOnline) return;
    return online.subscribe((pkt) => {
      if (pkt.type === "rematch_start") {
        finishSentRef.current = false;
        setMatchResult(null);
        setSnapshotUrl(null);
        setSurrenderStage("none");
        setConfirmSurrender(false);
        engineRef.current?.restart(false);
        return;
      }
      if (pkt.type === "stream") {
        if (pkt.stream.kind === "lane_pos") {
          const pos = pkt.stream.payload as {
            activeX: number;
            activeDir: 1 | -1;
            speed: number;
            activeWidth: number;
          };
          const side = pkt.stream.fromSlot === online.mySlot ? "right" : "left";
          if (side === "left" || online.isSpectator) {
            engineRef.current?.applyOnlinePos(side, pos);
          }
        }
        return;
      }
      if (pkt.type === "event" && pkt.event.kind === "lane_drop") {
        const payload = pkt.event.payload as OnlineLaneDropPayload;
        const side = pkt.event.fromSlot === online.mySlot ? "right" : "left";
        if (side === "left" || pkt.isReplay || online.isSpectator) {
          engineRef.current?.applyOnlineDrop(side, payload, pkt.isReplay);
        }
      }
    });
  }, [isOnline, online]);

  // Forfeit sync from room
  useEffect(() => {
    if (!isOnline || online.status !== "finished" || matchResult) return;
    if (online.winReason === "forfeit") {
      const iWon = online.winnerSlot === online.mySlot;
      engineRef.current?.forceFinish(
        iWon ? "right" : "left",
        iWon ? oppName : displayMyName
      );
    }
  }, [isOnline, online.status, online.winReason, online.winnerSlot, online.mySlot, matchResult, oppName, displayMyName]);

  const toggleMute = () => {
    const next = !muted;
    stackSound.muted = next;
    setMuted(next);
  };

  const handleRestart = () => {
    stackSound.unlock();
    finishSentRef.current = false;
    setMatchResult(null);
    setSnapshotUrl(null);
    setSurrenderStage("none");
    setConfirmSurrender(false);
    if (isOnline) {
      online.requestRematch();
      return;
    }
    engineRef.current?.restart(false);
  };

  const handleConfirmSurrender = () => {
    const best = Math.max(hud.leftScore, hud.rightScore);
    const stage: "early" | "mid" | "late" = best >= 18 ? "late" : best >= 7 ? "mid" : "early";
    setConfirmSurrender(false);
    setSurrenderStage(stage);
    engineRef.current?.forceFinish("left", displayMyName);
    if (isOnline) {
      online.forfeit();
    }
  };

  const isOver = Boolean(matchResult);

  return (
    <div
      className="fixed inset-0 flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#070b19] select-none"
      dir="ltr"
    >
      <div className="relative h-full w-full max-w-[540px] overflow-hidden shadow-2xl">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            e.preventDefault();
            engineRef.current?.handleCanvasPointerDown();
          }}
          className="block h-full w-full cursor-pointer touch-none"
        />

        {/* Top-left compact surrender button (matches loki rooms) */}
        <button
          type="button"
          onClick={() => setConfirmSurrender(true)}
          aria-label="انسحاب"
          className="absolute top-3.5 left-3 z-20 flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-[2.5px] border-[#111111] bg-white text-[#111111] shadow-[0_3px_0_rgba(0,0,0,0.25)] transition active:translate-y-0.5"
        >
          <Flag className="h-4.5 w-4.5" />
        </button>

        {/* Top-right sound toggle (exact Stack Duel placement) */}
        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? "تشغيل الصوت" : "كتم الصوت"}
          className="absolute top-3.5 right-3 z-20 flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-[2.5px] border-[#111111] bg-white text-[#111111] shadow-[0_3px_0_rgba(0,0,0,0.25)] transition active:translate-y-0.5"
        >
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>

        {online.isSpectator && (
          <div className="pointer-events-none absolute top-4 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/25 bg-black/65 px-3 py-1 text-xs font-extrabold text-white">
            وضع المشاهدة
          </div>
        )}

        {/* Exact Fast-Forward button when player falls vs bot */}
        {!isOnline &&
          hud.phase === "playing" &&
          hud.rightFallen &&
          !hud.leftFallen &&
          !matchResult && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                engineRef.current?.fastForwardBot();
              }}
              className="absolute bottom-20 left-1/2 z-20 -translate-x-1/2 cursor-pointer whitespace-nowrap rounded-2xl border-[2.5px] border-[#111111] bg-[#38bdf8] px-6 py-2.5 text-sm font-black text-[#111111] shadow-[0_4px_0_#111111] transition-transform hover:bg-[#56ccf9] active:translate-y-0.5 active:shadow-[0_2px_0_#111111] sm:text-base"
            >
              تسريع النتيجة
            </button>
          )}

        {/* Bottom Player Pill Badges — exact Stack Duel position with loki avatars, frames & banners */}
        <div className="pointer-events-none absolute inset-x-0 bottom-3.5 z-10 flex items-center justify-between gap-2 px-3">
          {/* Left Opponent Pill (Blue lane) */}
          <div
            className={`relative flex max-w-[46%] items-center gap-2 overflow-hidden rounded-full border-[2.5px] border-[#111111] py-1 pl-1 pr-3 shadow-[0_3px_0_rgba(0,0,0,0.28)] ${
              oppBanner ? "bg-[#0d2238]" : "bg-white"
            }`}
          >
            <PlayerBannerBg src={oppBanner} className="opacity-100" overlayClassName="bg-[#091829]/55" />
            <div className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2992cc] p-[2px] ring-2 ring-[#111111]">
              <PlayerAvatar
                name={oppName}
                photoUrl={oppAvatar}
                frameId={oppFrameId}
                isBot={!isOnline}
                size="sm"
                className="h-full w-full"
              />
            </div>
            <span
              className={`relative z-10 truncate text-xs font-black sm:text-sm ${
                oppBanner ? "text-white drop-shadow" : "text-[#111111]"
              }`}
              dir="auto"
            >
              {oppName}
            </span>
          </div>

          {/* Right Player Pill (Red lane) */}
          <div
            className={`relative flex max-w-[46%] items-center gap-2 overflow-hidden rounded-full border-[2.5px] border-[#111111] py-1 pl-3 pr-1 shadow-[0_3px_0_rgba(0,0,0,0.28)] ${
              myBanner ? "bg-[#2b1016]" : "bg-white"
            }`}
          >
            <PlayerBannerBg src={myBanner} className="opacity-100" overlayClassName="bg-[#1b090e]/55" />
            <span
              className={`relative z-10 truncate text-xs font-black sm:text-sm ${
                myBanner ? "text-white drop-shadow" : "text-[#111111]"
              }`}
              dir="auto"
            >
              {displayMyName}
            </span>
            <div className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f2706b] p-[2px] ring-2 ring-[#111111]">
              <PlayerAvatar
                name={displayMyName}
                photoUrl={playerAvatar}
                frameId={playerFrameId}
                size="sm"
                className="h-full w-full"
              />
            </div>
          </div>
        </div>

        {/* Slim bottom edge strip matching the exact game */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex h-1.5">
          <div className="flex-1 border-r border-[#111111] bg-white/75" />
          <div className="flex-1 bg-white/75" />
        </div>
      </div>

      <SurrenderConfirmModal
        open={confirmSurrender}
        onCancel={() => setConfirmSurrender(false)}
        onConfirm={handleConfirmSurrender}
      />

      {isOver && matchResult && (
        <GameEndScreen
          outcome={
            matchResult.isDraw
              ? "draw"
              : matchResult.winnerTheme === "red"
                ? "win"
                : "loss"
          }
          reason={
            matchResult.withdrawnName
              ? `انسحب ${matchResult.withdrawnName} من التحدي!`
              : `أطول سلسلة بالضبط: ${matchResult.playerMaxStreak}`
          }
          scoreText={`${matchResult.playerScore} - ${matchResult.opponentScore}`}
          preview={
            snapshotUrl ? (
              <img
                src={snapshotUrl}
                alt="اللحظة الأخيرة"
                className="block max-h-[39vh] w-auto max-w-full bg-[#090f24] object-contain"
              />
            ) : null
          }
          surrenderStage={surrenderStage}
          playerName={displayMyName}
          playerAvatar={playerAvatar}
          playerFrameId={playerFrameId}
          botName={oppName}
          botAvatar={oppAvatar}
          botFrameId={oppFrameId}
          onRematch={handleRestart}
          onExit={onExit}
        />
      )}
    </div>
  );
}

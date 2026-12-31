import { useEffect, useRef, useState } from "react";
import { HelpCircle } from "lucide-react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { PlayerAvatar } from "../../miniapp/PlayerAvatar";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";
import { DartsEngine } from "./game/dartsEngine";
import { applyScoreThrow, evaluateDartHit } from "./game/dartsScoring";
import { dartsSound } from "./game/dartsSound";
import type {
  DartsSettings,
  Difficulty,
  HudSnapshot,
  PlayerSide,
  RoundThrowRecord,
  StartingScore,
} from "./game/dartsTypes";

interface DartsGameWrapperProps {
  difficulty: Difficulty;
  startingScore?: StartingScore;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName?: string;
  botAvatar?: string | null;
  onExit: () => void;
}

export function DartsGameWrapper({
  difficulty,
  startingScore = 300,
  playerName,
  playerAvatar,
  playerFrameId,
  botName = "𝒍𝒐𝒌𝒊",
  botAvatar,
  onExit,
}: DartsGameWrapperProps) {
  const online = useOnlineMatch();
  const isOnline = online.isOnline;
  const mySide: PlayerSide = isOnline ? (online.mySlot === 0 ? "red" : "blue") : "red";
  const opponentName = isOnline ? online.opponent?.name || botName : botName;
  const opponentAvatar = isOnline ? online.opponent?.photoUrl || botAvatar : botAvatar;
  const opponentFrameId = isOnline ? online.opponent?.frameId || null : null;

  const [scoreGoal, setScoreGoal] = useState<StartingScore>(startingScore);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [surrendered, setSurrendered] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [matchKey, setMatchKey] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DartsEngine | null>(null);
  const capturedRef = useRef(false);
  const lockedXRef = useRef(0);
  const onlineScoresRef = useRef<{ red: number; blue: number; round: number }>({
    red: startingScore,
    blue: startingScore,
    round: 1,
  });
  const onlineTurnTimerRef = useRef<number | null>(null);

  const captureBoard = () => {
    try {
      if (canvasRef.current) {
        setSnapshotUrl(canvasRef.current.toDataURL("image/jpeg", 0.85));
      }
    } catch {}
  };

  useEffect(() => {
    if (!canvasRef.current) return;
    capturedRef.current = false;
    onlineScoresRef.current = { red: scoreGoal, blue: scoreGoal, round: 1 };
    dartsSound.unlock();

    const redName = mySide === "red" ? playerName || "انت" : opponentName;
    const blueName = mySide === "blue" ? playerName || "انت" : opponentName;

    const settings: DartsSettings = {
      startingScore: scoreGoal,
      difficulty,
      aimSpeed: "normal",
      haptics: true,
    };

    const engine = new DartsEngine({
      canvas: canvasRef.current,
      mode: isOnline ? "online" : "bot",
      mySide,
      redName,
      blueName,
      settings,
      onHudUpdate: (snapshot) => {
        if (snapshot.phase === "finished" && !capturedRef.current) {
          capturedRef.current = true;
          captureBoard();
        }
        setHud(snapshot);
      },
      onSendOnlineAction: isOnline
        ? (action) => {
            if (action.type === "lock_x") {
              lockedXRef.current = action.value;
              online.sendMove("darts_lock_x", { value: action.value });
            } else if (action.type === "lock_y") {
              const xNorm = lockedXRef.current;
              const yNorm = action.value;
              const side = mySide;
              const cur = onlineScoresRef.current;
              const currentScore = side === "red" ? cur.red : cur.blue;
              const raw = evaluateDartHit(xNorm, yNorm);
              const { nextRemaining, result } = applyScoreThrow(currentScore, raw);
              const redAfter = side === "red" ? nextRemaining : cur.red;
              const blueAfter = side === "blue" ? nextRemaining : cur.blue;
              const winnerSide: PlayerSide | null = result.isCheckout ? side : null;
              const record: RoundThrowRecord = {
                round: cur.round,
                side,
                playerName: playerName || "انت",
                hitScore: result.isBust ? 0 : result.score,
                shortTag: result.shortTag,
                labelAr: result.labelAr,
                remainingAfter: nextRemaining,
                isBust: Boolean(result.isBust),
                isCheckout: Boolean(result.isCheckout),
                xNorm,
                yNorm,
              };
              const nextSide: PlayerSide = side === "red" ? "blue" : "red";
              const nextRound = nextSide === "red" ? cur.round + 1 : cur.round;
              onlineScoresRef.current = { red: redAfter, blue: blueAfter, round: nextRound };

              const payload = {
                side,
                xNorm,
                yNorm,
                redScore: redAfter,
                blueScore: blueAfter,
                round: nextRound,
                record,
                winnerSide,
                winnerName: winnerSide ? playerName || "انت" : undefined,
                nextSide,
              };

              online.sendMove("darts_throw", payload, {
                nextTurn: nextSide === "red" ? 0 : 1,
              });
              if (winnerSide) {
                online.sendFinish(online.mySlot, "checkout");
              }

              engine.applyOnlineState({ type: "throw_resolved", ...payload });
              if (!winnerSide) {
                if (onlineTurnTimerRef.current !== null) {
                  window.clearTimeout(onlineTurnTimerRef.current);
                }
                onlineTurnTimerRef.current = window.setTimeout(() => {
                  engine.applyOnlineState({
                    type: "state_sync",
                    phase: "turn_intro",
                    activeSide: nextSide,
                    redScore: redAfter,
                    blueScore: blueAfter,
                    round: nextRound,
                  });
                }, 1950);
              }
            }
          }
        : undefined,
    });

    engineRef.current = engine;

    if (isOnline) {
      const startSide: PlayerSide = online.turn === 0 ? "red" : "blue";
      engine.applyOnlineState({
        type: "state_sync",
        phase: "turn_intro",
        activeSide: startSide,
        redScore: scoreGoal,
        blueScore: scoreGoal,
        round: 1,
        redName,
        blueName,
      });
    }

    return () => {
      if (onlineTurnTimerRef.current !== null) {
        window.clearTimeout(onlineTurnTimerRef.current);
        onlineTurnTimerRef.current = null;
      }
      engine.destroy();
      engineRef.current = null;
    };
  }, [isOnline, mySide, scoreGoal, difficulty, playerName, opponentName, matchKey]);

  // Subscribe to online events
  useEffect(() => {
    if (!isOnline) return;
    return online.subscribe((packet) => {
      const engine = engineRef.current;
      if (packet.type === "rematch_start") {
        capturedRef.current = false;
        setSnapshotUrl(null);
        setSurrendered(false);
        setConfirmSurrender(false);
        setHud(null);
        setMatchKey((prev) => prev + 1);
        return;
      }
      if (packet.type === "event" && engine) {
        const { event, isReplay } = packet;
        if (!isReplay && event.fromSlot === online.mySlot) return;
        if (event.kind === "darts_goal") {
          const data = event.payload as { startingScore?: StartingScore } | null;
          if (data?.startingScore) {
            setScoreGoal(data.startingScore);
            if (!isReplay) setMatchKey((k) => k + 1);
          }
          return;
        }
        if (event.kind === "darts_lock_x") {
          if (isReplay) return;
          const data = event.payload as { value?: number } | null;
          engine.applyOnlineState({
            type: "opponent_lock_x",
            value: Number(data?.value ?? 0),
          });
          return;
        }
        if (event.kind === "darts_throw") {
          const data = event.payload as {
            side: PlayerSide;
            xNorm: number;
            yNorm: number;
            redScore: number;
            blueScore: number;
            round: number;
            record: RoundThrowRecord;
            winnerSide?: PlayerSide | null;
            winnerName?: string;
            nextSide: PlayerSide;
          };
          onlineScoresRef.current = {
            red: data.redScore,
            blue: data.blueScore,
            round: data.round,
          };
          if (isReplay) {
            engine.applyOnlineState({
              type: "state_sync",
              phase: "turn_intro",
              activeSide: data.nextSide,
              redScore: data.redScore,
              blueScore: data.blueScore,
              round: data.round,
            });
            return;
          }
          engine.applyOnlineState({ type: "throw_resolved", ...data });
          if (!data.winnerSide) {
            if (onlineTurnTimerRef.current !== null) {
              window.clearTimeout(onlineTurnTimerRef.current);
            }
            onlineTurnTimerRef.current = window.setTimeout(() => {
              engine.applyOnlineState({
                type: "state_sync",
                phase: "turn_intro",
                activeSide: data.nextSide,
                redScore: data.redScore,
                blueScore: data.blueScore,
                round: data.round,
              });
            }, 1950);
          }
        }
      }
    });
  }, [isOnline, online]);

  // Handle remote forfeit
  useEffect(() => {
    if (!isOnline || online.status !== "finished" || online.winnerSlot === null) return;
    if (hud?.phase === "finished") return;
    const winSide: PlayerSide = online.winnerSlot === 0 ? "red" : "blue";
    captureBoard();
    engineRef.current?.applyOnlineState({
      type: "match_end",
      winnerSide: winSide,
      winnerName: winSide === mySide ? playerName : opponentName,
      reason: "withdraw",
    });
  }, [isOnline, online.status, online.winnerSlot, hud?.phase, mySide, playerName, opponentName]);

  const handleRematch = () => {
    dartsSound.unlock();
    capturedRef.current = false;
    setSnapshotUrl(null);
    setSurrendered(false);
    setConfirmSurrender(false);
    setHud(null);
    setMatchKey((prev) => prev + 1);
  };

  const didWin = surrendered
    ? false
    : isOnline && online.winnerSlot !== null && online.winnerSlot !== "draw"
      ? online.winnerSlot === online.mySlot
      : hud?.winnerSide === mySide;
  const isOver =
    surrendered ||
    (hud?.phase === "finished" && Boolean(hud.winnerSide)) ||
    (isOnline && online.status === "finished" && online.winnerSlot !== null);

  return (
    <div
      className="loki-wood-bg relative h-dvh w-full select-none overflow-hidden text-[#f6ead7] touch-manipulation"
      dir="rtl"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        if (confirmSurrender || isOver) return;
        engineRef.current?.handleAimTap();
      }}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      <div className="pointer-events-none fixed left-3 top-14 z-30 flex items-center gap-1.5 rounded-full border border-[#c99c62]/40 bg-[#2b1a0e]/88 px-2 py-0.5 shadow-md backdrop-blur-md">
        <PlayerAvatar
          name={playerName}
          photoUrl={playerAvatar}
          frameId={playerFrameId}
          size="xs"
          className="!h-5 !w-5"
        />
        <span className="max-w-[54px] truncate text-[10px] font-extrabold">
          {playerName || "انت"}
        </span>
        <span className="text-[9px] font-black text-[#d7ab71]">VS</span>
        <span className="max-w-[48px] truncate text-[10px] font-extrabold text-[#eb998d]">
          {opponentName}
        </span>
        <PlayerAvatar
          name={opponentName}
          photoUrl={opponentAvatar}
          frameId={opponentFrameId}
          isBot={!isOnline}
          size="xs"
          className="!h-5 !w-5"
        />
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setConfirmSurrender(true);
        }}
        className="fixed right-0 top-5 z-30 flex h-24 w-10 cursor-pointer items-center justify-center rounded-l-full bg-[#2f1e12]/95 text-[#f2d4a3] ring-1 ring-[#c99c62]/45 shadow-xl active:scale-95"
        aria-label="استسلام"
      >
        <span className="-rotate-90 whitespace-nowrap text-xs font-black tracking-wide">
          استسلام
        </span>
      </button>

      <div className="fixed left-3 top-3 z-30 flex items-center gap-0.5 rounded-full bg-[#2b1a0e]/92 p-0.5 ring-1 ring-[#c99c62]/40 backdrop-blur">
        {([200, 300, 350, 501] as StartingScore[]).map((val) => (
          <button
            key={val}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setScoreGoal(val);
              if (isOnline) {
                online.sendMove("darts_goal", { startingScore: val });
              }
              capturedRef.current = false;
              setSnapshotUrl(null);
              setSurrendered(false);
              setHud(null);
              setMatchKey((k) => k + 1);
            }}
            className={`cursor-pointer rounded-full px-2 py-1 text-[10px] font-extrabold tabular-nums transition ${
              scoreGoal === val
                ? "bg-[#d7ab71] text-[#24150a]"
                : "text-[#e5cfa8]/80 hover:bg-[#d7ab71]/20"
            }`}
          >
            {val}
          </button>
        ))}
      </div>

      {hud && (
        <div className="pointer-events-none fixed bottom-5 left-0 z-30 flex h-24 w-10 flex-col items-center justify-center rounded-r-full bg-[#2f1e12]/95 ring-1 ring-[#c99c62]/45 shadow-xl">
          <div className="flex -rotate-90 items-center gap-1 whitespace-nowrap text-sm font-black tabular-nums">
            <span className="text-[#eb7f70]">{hud.redScore}</span>
            <span className="text-[#c99c62]">•</span>
            <span className="text-[#f2d4a3]">{hud.blueScore}</span>
          </div>
        </div>
      )}

      {hud?.canToggleHelp && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            engineRef.current?.toggleHelp();
          }}
          className={`fixed left-4 top-[68%] z-30 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 shadow-lg ${
            hud.showHelp
              ? "border-[#d7ab71] bg-[#2f1e12] text-[#f5cb7b]"
              : "border-[#c99c62]/50 bg-[#24150a]/80 text-[#f6ead7]"
          }`}
          aria-label="شرح النقاط"
        >
          <HelpCircle className="h-5 w-5 stroke-[2.5]" />
        </button>
      )}

      <SurrenderConfirmModal
        open={confirmSurrender}
        onCancel={() => setConfirmSurrender(false)}
        onConfirm={() => {
          setConfirmSurrender(false);
          captureBoard();
          setSurrendered(true);
          if (isOnline) online.forfeit();
        }}
      />

      {isOver && (
        <GameEndScreen
          outcome={didWin ? "win" : "loss"}
          reason={
            surrendered
              ? "اخترت الاستسلام"
              : online.winReason === "withdraw" && didWin
                ? `انسحب ${opponentName}!`
                : didWin
                  ? "رميات دقيقة!"
                  : `تفوق ${opponentName}`
          }
          scoreText={hud ? `${hud.redScore} - ${hud.blueScore}` : undefined}
          preview={
            snapshotUrl ? (
              <img
                src={snapshotUrl}
                alt="اللحظة الأخيرة"
                className="block max-h-[38vh] w-full object-cover"
              />
            ) : null
          }
          playerName={playerName || "انت"}
          playerAvatar={playerAvatar}
          playerFrameId={playerFrameId}
          botName={opponentName}
          botAvatar={opponentAvatar}
          botFrameId={opponentFrameId}
          onRematch={handleRematch}
          onExit={onExit}
        />
      )}
    </div>
  );
}

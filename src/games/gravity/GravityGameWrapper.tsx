import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";
import { GravityRunArena } from "./components/GravityRunArena";
import type { GravityFlipPayload } from "./game/onlineClient";
import type {
  Difficulty,
  GameResult,
  GravitySyncRunner,
  GravityTickPayload,
  OnlineRoomSnapshot,
  PlayerSlot,
} from "./game/types";

interface GravityGameWrapperProps {
  difficulty: Difficulty;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName?: string;
  botAvatar?: string | null;
  onExit: () => void;
}

export function GravityGameWrapper({
  difficulty,
  playerName,
  playerAvatar,
  playerFrameId,
  botName = "𝒍𝒐𝒌𝒊",
  botAvatar,
  onExit,
}: GravityGameWrapperProps) {
  const online = useOnlineMatch();
  const isOnline = online.isOnline;
  const mySlot: PlayerSlot = online.mySlot === 0 ? "p1" : "p2";
  const opponentName = isOnline ? online.opponent?.name || botName : botName;
  const opponentAvatar = isOnline ? online.opponent?.photoUrl || botAvatar : botAvatar;
  const opponentFrameId = isOnline ? online.opponent?.frameId || null : null;

  const [matchKey, setMatchKey] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [surrendered, setSurrendered] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [latestGravityFlip, setLatestGravityFlip] = useState<{
    seq: number;
    flip: GravityFlipPayload;
  } | null>(null);
  const [latestGravityState, setLatestGravityState] = useState<GravityTickPayload | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const flipSeqRef = useRef(0);
  const runnersRef = useRef<{
    p1: GravitySyncRunner | null;
    p2: GravitySyncRunner | null;
  }>({ p1: null, p2: null });

  const onlineSnapshot = useMemo<OnlineRoomSnapshot>(
    () => ({
      roomId: online.roomId || "room",
      gameType: "gravity",
      status: online.status === "finished" ? "finished" : "playing",
      yourSlot: mySlot,
      players: {
        p1: {
          slot: "p1",
          name: online.mySlot === 0 ? playerName : opponentName,
          connected: (online.mySlot === 0 ? online.me : online.opponent)?.connected ?? true,
        },
        p2: {
          slot: "p2",
          name: online.mySlot === 1 ? playerName : opponentName,
          connected: (online.mySlot === 1 ? online.me : online.opponent)?.connected ?? true,
        },
      },
      seed: online.seed || 1337,
      winner:
        online.winnerSlot === 0
          ? "p1"
          : online.winnerSlot === 1
            ? "p2"
            : null,
      winReason:
        online.winReason === "forfeit"
          ? "forfeit"
          : online.winReason === "last_standing"
            ? "last_standing"
            : undefined,
    }),
    [
      online.roomId,
      online.status,
      online.seed,
      online.mySlot,
      online.me,
      online.opponent,
      online.winnerSlot,
      online.winReason,
      mySlot,
      playerName,
      opponentName,
    ]
  );

  useEffect(() => {
    if (!isOnline) return;
    return online.subscribe((packet) => {
      if (packet.type === "rematch_start") {
        flipSeqRef.current = 0;
        runnersRef.current = { p1: null, p2: null };
        setLatestGravityFlip(null);
        setLatestGravityState(null);
        setResult(null);
        setSnapshotUrl(null);
        setSurrendered(false);
        setConfirmSurrender(false);
        setMatchKey((k) => k + 1);
        return;
      }

      if (packet.type === "stream") {
        if (packet.stream.fromSlot === online.mySlot) return;
        if (packet.stream.kind === "grav_flip") {
          const flip = packet.stream.payload as GravityFlipPayload | null;
          if (flip) {
            flipSeqRef.current += 1;
            setLatestGravityFlip({ seq: flipSeqRef.current, flip });
          }
          return;
        }
        if (packet.stream.kind === "grav_state") {
          const data = packet.stream.payload as {
            slot: PlayerSlot;
            elapsedSec: number;
            cameraX: number;
            x: number;
            y: number;
            vy: number;
            gravityDir: 1 | -1;
            grounded: boolean;
            boostTimer: number;
            alive: boolean;
          } | null;
          if (data) {
            const runner: GravitySyncRunner = {
              slot: data.slot,
              x: data.x,
              y: data.y,
              vy: data.vy,
              gravityDir: data.gravityDir,
              grounded: data.grounded,
              boostTimer: data.boostTimer,
              alive: data.alive,
            };
            if (data.slot === "p1") runnersRef.current.p1 = runner;
            if (data.slot === "p2") runnersRef.current.p2 = runner;
            setLatestGravityState({
              elapsedSec: data.elapsedSec,
              cameraX: data.cameraX,
              finishLineX: null,
              runners: {
                p1: runnersRef.current.p1,
                p2: runnersRef.current.p2,
                p3: null,
              },
              winner: null,
            });
          }
        }
        return;
      }

      if (packet.type === "event" && packet.event.kind === "grav_crash") {
        if (packet.event.fromSlot === online.mySlot) return;
        const data = packet.event.payload as {
          slot: PlayerSlot;
          elapsedSec: number;
          cameraX: number;
        } | null;
        if (data) {
          setLatestGravityState({
            elapsedSec: data.elapsedSec + 0.01,
            cameraX: data.cameraX,
            finishLineX: null,
            runners: {
              p1: data.slot === "p1" ? { slot: "p1", x: 0, y: 0, vy: 0, gravityDir: 1, grounded: false, boostTimer: 0, alive: false } : runnersRef.current.p1,
              p2: data.slot === "p2" ? { slot: "p2", x: 0, y: 0, vy: 0, gravityDir: 1, grounded: false, boostTimer: 0, alive: false } : runnersRef.current.p2,
              p3: null,
            },
            winner: mySlot,
            winReason: "last_standing",
          });
        }
      }
    });
  }, [isOnline, online, mySlot]);

  const handleLocalFlip = useCallback(
    (flip: GravityFlipPayload) => {
      if (!isOnline) return;
      online.sendStream("grav_flip", flip);
    },
    [isOnline, online]
  );

  const handleLocalRunnerSync = useCallback(
    (payload: {
      slot: PlayerSlot;
      elapsedSec: number;
      cameraX: number;
      x: number;
      y: number;
      vy: number;
      gravityDir: 1 | -1;
      grounded: boolean;
      boostTimer: number;
      alive: boolean;
      crashed?: boolean;
    }) => {
      if (!isOnline) return;
      if (payload.slot === "p1" || payload.slot === "p2") {
        runnersRef.current[payload.slot] = {
          slot: payload.slot,
          x: payload.x,
          y: payload.y,
          vy: payload.vy,
          gravityDir: payload.gravityDir,
          grounded: payload.grounded,
          boostTimer: payload.boostTimer,
          alive: payload.alive,
        };
      }
      if (payload.crashed) {
        online.sendMove("grav_crash", {
          slot: payload.slot,
          elapsedSec: payload.elapsedSec,
          cameraX: payload.cameraX,
        });
        online.sendFinish(online.mySlot === 0 ? 1 : 0, "last_standing");
      } else {
        online.sendStream("grav_state", payload);
      }
    },
    [isOnline, online]
  );

  const captureCurrentCanvas = () => {
    try {
      const canvas = containerRef.current?.querySelector("canvas");
      if (canvas) {
        setSnapshotUrl(canvas.toDataURL("image/jpeg", 0.85));
      }
    } catch {}
  };

  return (
    <div ref={containerRef} className="loki-wood-bg relative h-dvh w-full overflow-hidden" dir="rtl">
      <GravityRunArena
        key={matchKey}
        mode={isOnline ? "online" : "bot"}
        difficulty={difficulty}
        playerName={playerName || "انت"}
        onlineSnapshot={isOnline ? onlineSnapshot : undefined}
        latestGravityState={isOnline ? latestGravityState : null}
        latestGravityFlip={isOnline ? latestGravityFlip : null}
        onLocalFlip={isOnline ? handleLocalFlip : undefined}
        onLocalRunnerSync={isOnline ? handleLocalRunnerSync : undefined}
        onExit={() => setConfirmSurrender(true)}
        onFinalSnapshot={(url) => setSnapshotUrl(url)}
        onGameOver={(res) => setResult(res)}
      />

      <SurrenderConfirmModal
        open={confirmSurrender}
        onCancel={() => setConfirmSurrender(false)}
        onConfirm={() => {
          setConfirmSurrender(false);
          captureCurrentCanvas();
          setSurrendered(true);
          if (isOnline) online.forfeit();
          setResult({
            gameId: "gravity",
            mode: isOnline ? "online" : "bot",
            winnerSlot: isOnline ? (mySlot === "p1" ? "p2" : "p1") : "bot",
            winnerName: opponentName,
            didLocalWin: false,
            difficulty,
            winReason: "forfeit",
          });
        }}
      />

      {result && (
        <GameEndScreen
          outcome={result.didLocalWin ? "win" : "loss"}
          reason={
            surrendered
              ? "اخترت الاستسلام"
              : result.winReason === "forfeit" && result.didLocalWin
                ? `انسحب ${opponentName}!`
                : result.didLocalWin
                  ? "وصلت للنهاية ببراعة!"
                  : `سبقك ${opponentName} هذه الجولة`
          }
          scoreText={
            typeof result.elapsedSeconds === "number"
              ? `${result.elapsedSeconds.toFixed(1)} ث`
              : undefined
          }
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
          onRematch={() => {
            setResult(null);
            setSnapshotUrl(null);
            setSurrendered(false);
            setConfirmSurrender(false);
            setMatchKey((k) => k + 1);
          }}
          onExit={onExit}
        />
      )}
    </div>
  );
}

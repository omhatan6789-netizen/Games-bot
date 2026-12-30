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
  const myIndex = isOnline ? online.myIndex : 0;
  const onlinePlayers = isOnline
    ? online.players.filter((p): p is NonNullable<typeof p> => p !== null)
    : [];
  const isMultiPlayer = isOnline && onlinePlayers.length > 2;
  const mySlot: PlayerSlot = myIndex === 0 ? "p1" : myIndex === 1 ? "p2" : "p3";
  const opponentName = isOnline ? online.opponent?.name || botName : botName;
  const opponentAvatar = isOnline ? online.opponent?.photoUrl || botAvatar : botAvatar;
  const opponentFrameId = isOnline ? online.opponent?.frameId || null : null;

  const [matchKey, setMatchKey] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [surrendered, setSurrendered] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [aliveMap, setAliveMap] = useState<Record<number, boolean>>({});
  const [latestGravityFlip, setLatestGravityFlip] = useState<{
    seq: number;
    flip: GravityFlipPayload;
  } | null>(null);
  const [latestGravityState, setLatestGravityState] = useState<GravityTickPayload | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const flipSeqRef = useRef(0);
  const aliveRef = useRef<Record<number, boolean>>({});
  const runnersRef = useRef<{
    p1: GravitySyncRunner | null;
    p2: GravitySyncRunner | null;
    p3: GravitySyncRunner | null;
  }>({ p1: null, p2: null, p3: null });

  // Initialize alive status for all players when match starts/resets
  useEffect(() => {
    if (!isOnline) return;
    const init: Record<number, boolean> = {};
    for (const p of onlinePlayers) init[p.slot] = true;
    aliveRef.current = init;
    setAliveMap(init);
  }, [isOnline, matchKey, onlinePlayers.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const onlineSnapshot = useMemo<OnlineRoomSnapshot>(
    () => {
      const p1Info = onlinePlayers[0];
      const p2Info = onlinePlayers[1];
      const p3Info = onlinePlayers[2];
      return {
        roomId: online.roomId || "room",
        gameType: "gravity",
        status: online.status === "finished" ? "finished" : "playing",
        yourSlot: mySlot,
        players: {
          p1: {
            slot: "p1",
            name: p1Info?.name || (myIndex === 0 ? playerName : opponentName),
            connected: p1Info?.connected ?? true,
          },
          p2: {
            slot: "p2",
            name: p2Info?.name || (myIndex === 1 ? playerName : opponentName),
            connected: p2Info?.connected ?? true,
          },
          ...(p3Info
            ? {
                p3: {
                  slot: "p3" as PlayerSlot,
                  name: p3Info.name,
                  connected: p3Info.connected,
                },
              }
            : {}),
        },
        seed: online.seed || 1337,
        winner:
          online.winnerSlot === 0
            ? "p1"
            : online.winnerSlot === 1
              ? "p2"
              : online.winnerSlot === 2
                ? "p3"
                : null,
        winReason:
          online.winReason === "forfeit"
            ? "forfeit"
            : online.winReason === "last_standing"
              ? "last_standing"
              : undefined,
      };
    },
    [
      online.roomId,
      online.status,
      online.seed,
      online.winnerSlot,
      online.winReason,
      onlinePlayers,
      myIndex,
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
        runnersRef.current = { p1: null, p2: null, p3: null };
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
        if (packet.stream.fromSlot === myIndex) return;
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
            slotIndex?: number;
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
            const mappedSlot: PlayerSlot =
              packet.stream.fromSlot === 0
                ? "p1"
                : packet.stream.fromSlot === 1
                  ? "p2"
                  : "p3";
            const runner: GravitySyncRunner = {
              slot: mappedSlot,
              x: data.x,
              y: data.y,
              vy: data.vy,
              gravityDir: data.gravityDir,
              grounded: data.grounded,
              boostTimer: data.boostTimer,
              alive: data.alive,
            };
            if (packet.stream.fromSlot < 3) {
              runnersRef.current[mappedSlot] = runner;
            }
            aliveRef.current[packet.stream.fromSlot] = data.alive;
            setLatestGravityState({
              elapsedSec: data.elapsedSec,
              cameraX: data.cameraX,
              finishLineX: null,
              runners: {
                p1: runnersRef.current.p1,
                p2: runnersRef.current.p2,
                p3: runnersRef.current.p3,
              },
              winner: null,
            });
          }
        }
        return;
      }

      if (packet.type === "event" && packet.event.kind === "grav_crash") {
        const crashedIdx = packet.event.fromSlot;
        aliveRef.current = { ...aliveRef.current, [crashedIdx]: false };
        setAliveMap({ ...aliveRef.current });

        if (crashedIdx === myIndex) return;
        const data = packet.event.payload as {
          slot: PlayerSlot;
          elapsedSec: number;
          cameraX: number;
        } | null;

        if (isMultiPlayer) {
          const aliveIndices = onlinePlayers
            .map((p) => p.slot)
            .filter((idx) => aliveRef.current[idx] !== false);
          if (aliveIndices.length <= 1) {
            const winnerIdx = aliveIndices[0] ?? myIndex;
            const iWon = winnerIdx === myIndex;
            const winnerInfo = onlinePlayers.find((p) => p.slot === winnerIdx);
            if (iWon) online.sendFinish(myIndex, "last_standing");
            setResult({
              gameId: "gravity",
              mode: "online",
              winnerSlot: winnerIdx === 0 ? "p1" : winnerIdx === 1 ? "p2" : "p3",
              winnerName: winnerInfo?.name || (iWon ? playerName : opponentName),
              didLocalWin: iWon,
              difficulty,
              winReason: "last_standing",
              elapsedSeconds: data?.elapsedSec,
            });
          }
          return;
        }

        if (data) {
          setLatestGravityState({
            elapsedSec: data.elapsedSec + 0.01,
            cameraX: data.cameraX,
            finishLineX: null,
            runners: {
              p1: data.slot === "p1" ? { slot: "p1", x: 0, y: 0, vy: 0, gravityDir: 1, grounded: false, boostTimer: 0, alive: false } : runnersRef.current.p1,
              p2: data.slot === "p2" ? { slot: "p2", x: 0, y: 0, vy: 0, gravityDir: 1, grounded: false, boostTimer: 0, alive: false } : runnersRef.current.p2,
              p3: data.slot === "p3" ? { slot: "p3", x: 0, y: 0, vy: 0, gravityDir: 1, grounded: false, boostTimer: 0, alive: false } : runnersRef.current.p3,
            },
            winner: mySlot,
            winReason: "last_standing",
          });
        }
      }
    });
  }, [isOnline, online, myIndex, mySlot, isMultiPlayer, onlinePlayers, playerName, opponentName, difficulty]);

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
      if (payload.slot === "p1" || payload.slot === "p2" || payload.slot === "p3") {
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
        aliveRef.current = { ...aliveRef.current, [myIndex]: false };
        setAliveMap({ ...aliveRef.current });
        online.sendMove("grav_crash", {
          slot: payload.slot,
          slotIndex: myIndex,
          elapsedSec: payload.elapsedSec,
          cameraX: payload.cameraX,
        });
        if (!isMultiPlayer) {
          online.sendFinish(myIndex === 0 ? 1 : 0, "last_standing");
        }
      } else {
        online.sendStream("grav_state", { ...payload, slotIndex: myIndex });
      }
    },
    [isOnline, online, myIndex, isMultiPlayer]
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
      {isMultiPlayer && !result && (
        <div className="pointer-events-none absolute left-1/2 top-12 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-md">
          {onlinePlayers.map((p) => {
            const alive = aliveMap[p.slot] !== false;
            return (
              <span
                key={p.slot}
                className={`flex items-center gap-1 rounded-full px-2 py-0.5 ${
                  alive
                    ? p.slot === myIndex
                      ? "bg-emerald-500/30 text-emerald-200"
                      : "bg-white/15 text-white"
                    : "bg-rose-500/25 text-rose-300 line-through opacity-70"
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${alive ? "bg-emerald-400" : "bg-rose-400"}`} />
                <span className="max-w-[58px] truncate">{p.name}</span>
              </span>
            );
          })}
        </div>
      )}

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
        onGameOver={(res) => {
          if (isMultiPlayer && !res.didLocalWin) {
            aliveRef.current = { ...aliveRef.current, [myIndex]: false };
            setAliveMap({ ...aliveRef.current });
            const remaining = onlinePlayers.filter((p) => aliveRef.current[p.slot] !== false);
            if (remaining.length > 1) return;
          }
          setResult(res);
        }}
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
                  ? isMultiPlayer
                    ? "بقيت الصامد الأخير!"
                    : "وصلت للنهاية ببراعة!"
                  : `فاز ${result.winnerName || opponentName} هذه الجولة`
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

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GameEndScreen } from "../../miniapp/GameEndScreen";
import { useGameReward } from "../../miniapp/GameRewardContext";
import { useOnlineMatch } from "../../miniapp/OnlineMatchContext";
import { createSeededRng } from "../../miniapp/seededRng";
import { SurrenderConfirmModal } from "../../miniapp/SurrenderConfirmModal";
import { SnowballArena } from "./components/SnowballArena";
import {
  MAX_HP,
  PIXELS_PER_METER,
  WORLD_WIDTH,
  resolveOnlineShotOnServer,
  type TerrainConfig,
  type TerrainPoint,
} from "./game/ballistics";
import type { AimSyncPayload, OnlineGameClient } from "./game/onlineClient";
import type {
  Difficulty,
  GameResult,
  OnlineRoomSnapshot,
  OnlineShotOutcome,
  PlayerSlot,
} from "./game/types";

function buildSeededSetup(seed: number): {
  terrain: TerrainConfig;
  p1X: number;
  p2X: number;
} {
  const rng = createSeededRng(seed || 1337);
  const targetMeters = 40 + rng() * 40;
  const targetDist = Math.round(targetMeters * PIXELS_PER_METER);
  const centerShift = Math.round((rng() - 0.5) * 200);
  const midX = WORLD_WIDTH / 2 + centerShift;
  const p1X = Math.max(280, Math.round(midX - targetDist / 2));
  const p2X = Math.min(WORLD_WIDTH - 280, p1X + targetDist);
  const actualDist = p2X - p1X;
  const canyonWidth = Math.min(
    actualDist - 150,
    340 + Math.round(rng() * Math.min(440, Math.max(80, actualDist - 490)))
  );
  const canyonShift = Math.round(
    (rng() - 0.5) * Math.max(0, actualDist - canyonWidth - 180) * 0.5
  );
  const canyonCenter = (p1X + p2X) / 2 + canyonShift;
  const leftEdgeX = Math.max(p1X + 65, Math.round(canyonCenter - canyonWidth / 2));
  const rightEdgeX = Math.min(p2X - 65, Math.round(canyonCenter + canyonWidth / 2));

  const leftPlateauY = 475 + Math.round(rng() * 90);
  const rightPlateauY = 465 + Math.round(rng() * 100);
  const maxPlateauY = Math.max(leftPlateauY, rightPlateauY);
  const valleyY = Math.min(720, maxPlateauY + 95 + Math.round(rng() * 75));
  const slopeW = Math.min(165, Math.floor((rightEdgeX - leftEdgeX) * 0.34));
  const points: TerrainPoint[] = [
    { x: -200, y: leftPlateauY },
    { x: leftEdgeX, y: leftPlateauY },
    { x: leftEdgeX + slopeW, y: valleyY },
    { x: rightEdgeX - slopeW, y: valleyY },
    { x: rightEdgeX, y: rightPlateauY },
    { x: WORLD_WIDTH + 200, y: rightPlateauY },
  ];

  return {
    terrain: {
      points,
      leftPlateauY,
      rightPlateauY,
      valleyY,
      leftEdgeX,
      rightEdgeX,
    },
    p1X,
    p2X,
  };
}

interface SnowballGameWrapperProps {
  difficulty: Difficulty;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  botName?: string;
  botAvatar?: string | null;
  onExit: () => void;
}

export function SnowballGameWrapper({
  difficulty,
  playerName,
  playerAvatar,
  playerFrameId,
  botName = "𝒍𝒐𝒌𝒊",
  botAvatar,
  onExit,
}: SnowballGameWrapperProps) {
  const online = useOnlineMatch();
  const { customBanner } = useGameReward();
  const isOnline = online.isOnline;
  const mySlot: PlayerSlot = online.myIndex === 1 ? "p2" : "p1";
  const p1Meta = isOnline ? online.players[0] : null;
  const p2Meta = isOnline ? online.players[1] : null;
  const opponentMeta = isOnline ? online.opponent : null;
  const opponentName = isOnline ? opponentMeta?.name || botName : botName;
  const opponentAvatar = isOnline ? opponentMeta?.photoUrl || botAvatar : botAvatar;
  const opponentFrameId = isOnline ? opponentMeta?.frameId || null : null;

  const myEffectiveBanner = online.isSpectator
    ? online.me?.bannerUrl || null
    : online.me?.bannerUrl || customBanner || null;

  const leftName = isOnline ? p1Meta?.name || (mySlot === "p1" ? playerName : opponentName) : playerName || "انت";
  const leftAvatar = isOnline ? p1Meta?.photoUrl || (mySlot === "p1" ? playerAvatar : opponentAvatar) : playerAvatar;
  const leftFrameId = isOnline ? p1Meta?.frameId || (mySlot === "p1" ? playerFrameId : null) : playerFrameId;
  const leftBanner = isOnline ? p1Meta?.bannerUrl || (mySlot === "p1" ? myEffectiveBanner : null) : customBanner || null;

  const rightName = isOnline ? p2Meta?.name || (mySlot === "p2" ? playerName : opponentName) : botName;
  const rightAvatar = isOnline ? p2Meta?.photoUrl || (mySlot === "p2" ? playerAvatar : opponentAvatar) : botAvatar;
  const rightFrameId = isOnline ? p2Meta?.frameId || (mySlot === "p2" ? playerFrameId : null) : null;
  const rightBanner = isOnline ? p2Meta?.bannerUrl || (mySlot === "p2" ? myEffectiveBanner : null) : null;

  const [matchKey, setMatchKey] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [surrendered, setSurrendered] = useState(false);
  const [confirmSurrender, setConfirmSurrender] = useState(false);
  const [latestOnlineShot, setLatestOnlineShot] = useState<{
    seq: number;
    outcome: OnlineShotOutcome;
  } | null>(null);
  const [remoteAimSync, setRemoteAimSync] = useState<AimSyncPayload | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const shotSeqRef = useRef(0);

  const seededSetup = useMemo(() => buildSeededSetup(online.seed), [online.seed]);

  const [onlineSnap, setOnlineSnap] = useState<OnlineRoomSnapshot>(() => ({
    roomId: online.roomId || "room",
    status: "playing",
    yourSlot: mySlot,
    players: {
      p1: { slot: "p1", name: mySlot === "p1" ? playerName : opponentName, connected: true },
      p2: { slot: "p2", name: mySlot === "p2" ? playerName : opponentName, connected: true },
    },
    terrain: seededSetup.terrain,
    turn: online.turn === 0 ? "p1" : "p2",
    turnCount: 1,
    p1X: seededSetup.p1X,
    p2X: seededSetup.p2X,
    p1Hp: MAX_HP,
    p2Hp: MAX_HP,
    winner: null,
  }));

  const snapRef = useRef(onlineSnap);
  snapRef.current = onlineSnap;

  useEffect(() => {
    if (!isOnline) return;
    setOnlineSnap((prev) => {
      const shouldResetTerrain =
        prev.turnCount === 1 &&
        prev.p1Hp === MAX_HP &&
        prev.p2Hp === MAX_HP &&
        online.seed > 0 &&
        prev.terrain.leftPlateauY !== seededSetup.terrain.leftPlateauY;
      return {
        ...prev,
        roomId: online.roomId || prev.roomId,
        yourSlot: mySlot,
        terrain: shouldResetTerrain ? seededSetup.terrain : prev.terrain,
        p1X: shouldResetTerrain ? seededSetup.p1X : prev.p1X,
        p2X: shouldResetTerrain ? seededSetup.p2X : prev.p2X,
        turn: shouldResetTerrain ? (online.turn === 0 ? "p1" : "p2") : prev.turn,
        status: online.status === "finished" ? "finished" : "playing",
        winner:
          online.winnerSlot === 0
            ? "p1"
            : online.winnerSlot === 1
              ? "p2"
              : prev.winner,
        winReason: online.winReason === "forfeit" ? "forfeit" : prev.winReason,
        players: {
          p1: {
            slot: "p1",
            name: leftName,
            connected: p1Meta?.connected ?? true,
          },
          p2: {
            slot: "p2",
            name: rightName,
            connected: p2Meta?.connected ?? true,
          },
        },
      };
    });
  }, [
    isOnline,
    online.roomId,
    online.seed,
    online.turn,
    online.status,
    online.winnerSlot,
    online.winReason,
    p1Meta?.connected,
    p2Meta?.connected,
    seededSetup,
    mySlot,
    leftName,
    rightName,
  ]);

  useEffect(() => {
    if (!isOnline) return;
    return online.subscribe((packet) => {
      if (packet.type === "rematch_start") {
        const nextSetup = buildSeededSetup(packet.seed);
        shotSeqRef.current = 0;
        setLatestOnlineShot(null);
        setRemoteAimSync(null);
        setResult(null);
        setSnapshotUrl(null);
        setSurrendered(false);
        setConfirmSurrender(false);
        setOnlineSnap({
          roomId: online.roomId || "room",
          status: "playing",
          yourSlot: packet.yourSlot === 0 ? "p1" : "p2",
          players: {
            p1: { slot: "p1", name: packet.yourSlot === 0 ? playerName : opponentName, connected: true },
            p2: { slot: "p2", name: packet.yourSlot === 1 ? playerName : opponentName, connected: true },
          },
          terrain: nextSetup.terrain,
          turn: packet.turn === 0 ? "p1" : "p2",
          turnCount: 1,
          p1X: nextSetup.p1X,
          p2X: nextSetup.p2X,
          p1Hp: MAX_HP,
          p2Hp: MAX_HP,
          winner: null,
        });
        setMatchKey((k) => k + 1);
        return;
      }

      if (packet.type === "stream" && packet.stream.kind === "snow_aim") {
        if (packet.stream.fromSlot === online.mySlot) return;
        const aim = packet.stream.payload as AimSyncPayload | null;
        if (aim) setRemoteAimSync(aim);
        return;
      }

      if (packet.type === "event" && packet.event.kind === "snow_shot") {
        if (packet.event.fromSlot === online.mySlot && !packet.isReplay) return;
        const outcome = packet.event.payload as OnlineShotOutcome;
        setRemoteAimSync(null);
        // Fast-forward silently during replay (mid-game rejoin) instead of animating old shots
        if (!packet.isReplay) {
          shotSeqRef.current += 1;
          setLatestOnlineShot({ seq: shotSeqRef.current, outcome });
        }
        setOnlineSnap((prev) => ({
          ...prev,
          p1X: outcome.p1X,
          p2X: outcome.p2X,
          p1Hp: outcome.p1Hp,
          p2Hp: outcome.p2Hp,
          turn: outcome.nextTurn,
          turnCount: outcome.turnCount,
          winner: outcome.winner,
          status: outcome.winner ? "finished" : "playing",
          winReason: outcome.winner ? "ko" : undefined,
        }));
      }
    });
  }, [isOnline, online, playerName, opponentName]);

  const onlineClientAdapter = useMemo(() => {
    if (!isOnline) return undefined;
    const adapter = {
      sendAimSync: (active: boolean, forcePercent: number, angleDeg: number) => {
        online.sendStream("snow_aim", {
          slot: mySlot,
          active,
          forcePercent,
          angleDeg,
        } satisfies AimSyncPayload);
      },
      fireShot: (vx: number, vy: number) => {
        const snap = snapRef.current;
        const resolved = resolveOnlineShotOnServer(
          snap.terrain,
          mySlot,
          vx,
          vy,
          snap.p1X,
          snap.p2X,
          snap.p1Hp,
          snap.p2Hp
        );
        const nextTurn: PlayerSlot = mySlot === "p1" ? "p2" : "p1";
        const outcome: OnlineShotOutcome = {
          shooterSlot: mySlot,
          vx,
          vy,
          hitTarget: resolved.hitTarget,
          hitType: resolved.hitType,
          impactX: resolved.impactX,
          impactY: resolved.impactY,
          p1X: resolved.newP1X,
          p2X: resolved.newP2X,
          p1Hp: resolved.newP1Hp,
          p2Hp: resolved.newP2Hp,
          winner: resolved.winner,
          nextTurn,
          turnCount: snap.turnCount + 1,
        };
        shotSeqRef.current += 1;
        setLatestOnlineShot({ seq: shotSeqRef.current, outcome });
        setOnlineSnap((prev) => ({
          ...prev,
          p1X: outcome.p1X,
          p2X: outcome.p2X,
          p1Hp: outcome.p1Hp,
          p2Hp: outcome.p2Hp,
          turn: outcome.nextTurn,
          turnCount: outcome.turnCount,
          winner: outcome.winner,
          status: outcome.winner ? "finished" : "playing",
          winReason: outcome.winner ? "ko" : undefined,
        }));
        online.sendMove("snow_shot", outcome, {
          nextTurn: nextTurn === "p1" ? 0 : 1,
        });
        if (outcome.winner) {
          online.sendFinish(outcome.winner === "p1" ? 0 : 1, "ko");
        }
      },
      requestRematch: () => online.requestRematch(),
      leaveRoom: () => online.forfeit(),
    };
    return adapter as unknown as OnlineGameClient;
  }, [isOnline, mySlot, online]);

  const captureCurrentCanvas = () => {
    try {
      const canvas = containerRef.current?.querySelector("canvas");
      if (canvas) {
        setSnapshotUrl(canvas.toDataURL("image/jpeg", 0.85));
      }
    } catch {}
  };

  const handleOpenExit = useCallback(() => setConfirmSurrender(true), []);
  const handleFinalSnapshot = useCallback((url: string) => setSnapshotUrl(url), []);
  const handleGameOver = useCallback((res: GameResult) => setResult(res), []);

  return (
    <div ref={containerRef} className="loki-wood-bg relative h-dvh w-full overflow-hidden" dir="rtl">
      <SnowballArena
        key={matchKey}
        mode={isOnline ? "online" : "bot"}
        difficulty={difficulty}
        playerName={leftName}
        playerAvatar={leftAvatar}
        playerFrameId={leftFrameId}
        playerBanner={leftBanner}
        botName={rightName}
        botAvatar={rightAvatar}
        botFrameId={rightFrameId}
        botBanner={rightBanner}
        botIsBot={!isOnline}
        onlineSnapshot={isOnline ? onlineSnap : undefined}
        onlineClient={onlineClientAdapter}
        latestOnlineShot={isOnline ? latestOnlineShot : null}
        remoteAimSync={isOnline ? remoteAimSync : null}
        onExit={handleOpenExit}
        onFinalSnapshot={handleFinalSnapshot}
        onGameOver={handleGameOver}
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
                  ? "إصاباتك الثلجية أسقطت خصمك!"
                  : `تفوق ${opponentName} هذه المرة`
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

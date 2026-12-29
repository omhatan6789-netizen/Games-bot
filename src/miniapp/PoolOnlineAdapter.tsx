import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PoolGame } from "../games/pool/components/PoolGame";
import {
  MAX_BREAK_SHOT_SPEED,
  MAX_SHOT_SPEED,
  createInitialPoolBalls,
  evaluatePoolTurn,
  findNearestValidCueSpot,
  stepPoolPhysics,
  type BotDifficulty,
  type PoolBall,
  type PoolGroup,
  type PoolRoomSnapshot,
  type PoolSpin,
} from "../games/pool/game/poolPhysics";
import type { OnlineStreamPacket } from "../games/pool/types";
import { useOnlineMatch } from "./OnlineMatchContext";
import { PlayerAvatar } from "./PlayerAvatar";

interface PoolOnlineAdapterProps {
  difficulty: BotDifficulty;
  playerName: string;
  playerAvatar: string | null;
  playerFrameId: string | null;
  botAvatar: string | null;
  clientId: string;
  muted: boolean;
  onToggleMute: () => void;
  myCueId: string;
  myThemeId: string;
  ownedCueIds: string[];
  onChangeItems: (next: { cueId: string; themeId: string }) => void;
  onExit: () => void;
}

interface PoolShootPayload {
  shotSeq: number;
  shooterSlot: 0 | 1;
  angle: number;
  powerNorm: number;
  spin: PoolSpin;
  cuePos?: { x: number; y: number } | null;
  balls: PoolBall[];
  isBreakShot: boolean;
}

interface PoolSettlePayload {
  shotSeq: number;
  balls: PoolBall[];
  pocketedOrder: number[];
  turn: 0 | 1;
  ballInHand: boolean;
  isBreakShot: boolean;
  statusMessage: string;
  p1Group: PoolGroup;
  p2Group: PoolGroup;
  winnerSlot: 0 | 1 | null;
  winReason: string | null;
}

const FIXED_DT = 1 / 60;

export function PoolOnlineAdapter({
  difficulty,
  playerName,
  playerAvatar,
  playerFrameId,
  botAvatar,
  clientId,
  muted,
  onToggleMute,
  myCueId,
  myThemeId,
  ownedCueIds,
  onChangeItems,
  onExit,
}: PoolOnlineAdapterProps) {
  const online = useOnlineMatch();
  const streamHandlerRef = useRef<((pkt: OnlineStreamPacket) => void) | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const activeShotSeqRef = useRef(0);
  const emoteSeqRef = useRef(0);
  const cueOverridesRef = useRef<[string | null, string | null]>([null, null]);
  const aimHiddenRef = useRef<[boolean, boolean]>([false, false]);

  const [room, setRoom] = useState<PoolRoomSnapshot>(() => ({
    id: online.roomId || "room",
    hostId: online.me?.id || clientId,
    gameType: "pool",
    roomFormat: "1v1",
    maxPlayers: 2,
    status: "playing",
    balls: createInitialPoolBalls(),
    pocketedOrder: [],
    turn: online.turn,
    ballInHand: true,
    isBreakShot: true,
    shotMoving: false,
    statusMessage: online.turn === online.mySlot ? "دورك لكسر الطاولة!" : "دور خصمك...",
    players: [],
    spectatorsCount: 0,
    winnerSlot: null,
    winReason: null,
    remoteAim: null,
    activeSpin: { x: 0, y: 0 },
    shotSeq: 0,
    simTick: 0,
    turnStartedAt: Date.now(),
    turnDurationMs: 45000,
    serverNow: Date.now(),
    lastEmote: null,
  }));

  const roomRef = useRef(room);
  roomRef.current = room;

  const p1Meta = online.mySlot === 0 ? online.me : online.opponent;
  const p2Meta = online.mySlot === 1 ? online.me : online.opponent;
  const oppName = online.opponent?.name || "خصمك";
  const oppAvatar = online.opponent?.photoUrl || botAvatar;
  const oppFrameId = online.opponent?.frameId || null;

  // Keep player metadata & status synced with OnlineMatchContext
  useEffect(() => {
    setRoom((prev) => {
      const prevP0 = prev.players.find((p) => p.slot === 0);
      const prevP1 = prev.players.find((p) => p.slot === 1);
      const status: PoolRoomSnapshot["status"] =
        online.status === "finished"
          ? "finished"
          : online.status === "playing"
            ? "playing"
            : "lobby";
      return {
        ...prev,
        id: online.roomId || prev.id,
        status,
        winnerSlot:
          online.winnerSlot === 0 || online.winnerSlot === 1
            ? online.winnerSlot
            : prev.winnerSlot,
        winReason: online.winReason ?? prev.winReason,
        players: [
          {
            id: p1Meta?.id || "p0",
            name: p1Meta?.name || (online.mySlot === 0 ? playerName : oppName),
            slot: 0,
            group: prevP0?.group ?? null,
            cueId:
              cueOverridesRef.current[0] ||
              (online.mySlot === 0 ? myCueId : p1Meta?.cueId || "basic"),
            aimHidden: aimHiddenRef.current[0],
            connected: p1Meta?.connected ?? true,
            resigned: online.status === "finished" && online.winnerSlot === 1 && online.winReason === "forfeit",
          },
          {
            id: p2Meta?.id || "p1",
            name: p2Meta?.name || (online.mySlot === 1 ? playerName : oppName),
            slot: 1,
            group: prevP1?.group ?? null,
            cueId:
              cueOverridesRef.current[1] ||
              (online.mySlot === 1 ? myCueId : p2Meta?.cueId || "basic"),
            aimHidden: aimHiddenRef.current[1],
            connected: p2Meta?.connected ?? true,
            resigned: online.status === "finished" && online.winnerSlot === 0 && online.winReason === "forfeit",
          },
        ],
        serverNow: Date.now(),
      };
    });
  }, [
    online.roomId,
    online.status,
    online.mySlot,
    online.winnerSlot,
    online.winReason,
    p1Meta,
    p2Meta,
    myCueId,
    playerName,
    oppName,
  ]);

  const applyShotLocallyAndBroadcast = useCallback(
    (payload: PoolShootPayload, isLocalShooter: boolean) => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      activeShotSeqRef.current = Math.max(activeShotSeqRef.current, payload.shotSeq);

      const startBalls = payload.balls.map((b) => ({ ...b }));
      const cue = startBalls.find((b) => b.id === 0);
      if (cue) {
        if (payload.cuePos) {
          cue.x = payload.cuePos.x;
          cue.y = payload.cuePos.y;
          cue.pocketed = false;
        }
        const maxSpd = payload.isBreakShot ? MAX_BREAK_SHOT_SPEED : MAX_SHOT_SPEED;
        const speed = Math.max(140, Math.min(1, payload.powerNorm) * maxSpd);
        cue.vx = Math.cos(payload.angle) * speed;
        cue.vy = Math.sin(payload.angle) * speed;
      }

      setRoom((prev) => ({
        ...prev,
        balls: startBalls.map((b) => ({ ...b })),
        shotMoving: true,
        ballInHand: false,
        remoteAim: null,
        activeSpin: { ...payload.spin },
        shotSeq: payload.shotSeq,
        simTick: 0,
        serverNow: Date.now(),
      }));

      // Shooter simulates deterministic outcome once on client (zero server CPU on Render free tier).
      if (isLocalShooter) {
        const simBalls = startBalls.map((b) => ({ ...b }));
        const stateTrack = { firstHitBallId: null as number | null, spinApplied: false };
        const pocketedThisTurn: number[] = [];
        let ticks = 0;
        let moving = true;
        while (moving && ticks < 60 * 14) {
          ticks += 1;
          const res = stepPoolPhysics(
            simBalls,
            FIXED_DT,
            payload.spin,
            stateTrack,
            payload.isBreakShot
          );
          if (res.pocketedIds.length > 0) {
            pocketedThisTurn.push(...res.pocketedIds);
          }
          moving = res.moving;
        }

        const cur = roomRef.current;
        const p0Group = cur.players.find((p) => p.slot === 0)?.group ?? null;
        const p1Group = cur.players.find((p) => p.slot === 1)?.group ?? null;
        const evaluated = evaluatePoolTurn(
          simBalls,
          payload.shooterSlot,
          p0Group,
          p1Group,
          pocketedThisTurn,
          stateTrack.firstHitBallId,
          payload.isBreakShot
        );

        // Respawn cue ball if scratched
        if (evaluated.ballInHand) {
          const c = simBalls.find((b) => b.id === 0);
          if (c && c.pocketed) {
            const spot = findNearestValidCueSpot(simBalls, c.x, c.y);
            c.pocketed = false;
            c.x = spot.x;
            c.y = spot.y;
            c.vx = 0;
            c.vy = 0;
          }
        }

        const nextPocketedOrder = [...cur.pocketedOrder];
        for (const pid of pocketedThisTurn) {
          if (pid !== 0 && !nextPocketedOrder.includes(pid)) {
            nextPocketedOrder.push(pid);
          }
        }

        const waitMs = Math.max(450, Math.min(9500, Math.round((ticks / 60) * 1000) + 120));
        settleTimerRef.current = window.setTimeout(() => {
          settleTimerRef.current = null;
          const settle: PoolSettlePayload = {
            shotSeq: payload.shotSeq,
            balls: simBalls,
            pocketedOrder: nextPocketedOrder,
            turn: evaluated.nextTurn,
            ballInHand: evaluated.ballInHand,
            isBreakShot: false,
            statusMessage:
              evaluated.foulMessage ||
              (evaluated.winnerSlot !== null
                ? evaluated.winReason || "انتهت المباراة"
                : evaluated.nextTurn === payload.shooterSlot
                  ? "تسديدة موفقة! أكمل دورك"
                  : "تبدّل الدور"),
            p1Group: evaluated.p1Group,
            p2Group: evaluated.p2Group,
            winnerSlot: evaluated.winnerSlot,
            winReason: evaluated.winReason,
          };

          online.sendMove("pool_settle", settle, { nextTurn: settle.turn });
          if (settle.winnerSlot !== null) {
            online.sendFinish(settle.winnerSlot, settle.winReason || "pocket_8");
          }

          setRoom((prev) => ({
            ...prev,
            balls: settle.balls.map((b) => ({ ...b })),
            pocketedOrder: settle.pocketedOrder,
            turn: settle.turn,
            ballInHand: settle.ballInHand,
            isBreakShot: false,
            shotMoving: false,
            statusMessage: settle.statusMessage,
            status: settle.winnerSlot !== null ? "finished" : prev.status,
            winnerSlot: settle.winnerSlot,
            winReason: settle.winReason,
            turnStartedAt: Date.now(),
            serverNow: Date.now(),
            players: prev.players.map((p) => ({
              ...p,
              group: p.slot === 0 ? settle.p1Group : settle.p2Group,
            })),
          }));
        }, waitMs);
      }
    },
    [online]
  );

  // Subscribe to remote events and high-frequency stream packets
  useEffect(() => {
    return online.subscribe((packet) => {
      if (packet.type === "rematch_start") {
        if (settleTimerRef.current !== null) {
          window.clearTimeout(settleTimerRef.current);
          settleTimerRef.current = null;
        }
        activeShotSeqRef.current = 0;
        setRoom((prev) => ({
          ...prev,
          status: "playing",
          balls: createInitialPoolBalls(),
          pocketedOrder: [],
          turn: packet.turn,
          ballInHand: true,
          isBreakShot: true,
          shotMoving: false,
          statusMessage: packet.turn === packet.yourSlot ? "دورك لكسر الطاولة!" : "دور خصمك...",
          winnerSlot: null,
          winReason: null,
          remoteAim: null,
          shotSeq: 0,
          turnStartedAt: Date.now(),
          serverNow: Date.now(),
          players: prev.players.map((p) => ({ ...p, group: null, resigned: false })),
        }));
        return;
      }

      if (packet.type === "stream") {
        const { stream } = packet;
        if (stream.fromSlot === online.mySlot) return;
        if (stream.kind === "pool_aim") {
          const data = stream.payload as {
            angle: number;
            powerNorm: number;
            spin: PoolSpin;
          } | null;
          streamHandlerRef.current?.({ type: "pool_aim", remoteAim: data });
          return;
        }
        if (stream.kind === "pool_cue_pos") {
          const data = stream.payload as { x: number; y: number } | null;
          if (data && typeof data.x === "number" && typeof data.y === "number") {
            streamHandlerRef.current?.({ type: "pool_cue_pos", x: data.x, y: data.y });
          }
          return;
        }
        if (stream.kind === "pool_balls") {
          const data = stream.payload as {
            balls: PoolBall[];
            shotSeq?: number;
            simTick?: number;
          } | null;
          if (data && Array.isArray(data.balls)) {
            streamHandlerRef.current?.({
              type: "pool_balls",
              balls: data.balls,
              shotSeq: data.shotSeq,
              simTick: data.simTick,
            });
          }
        }
        return;
      }

      if (packet.type === "event") {
        const { event } = packet;
        if (event.kind === "pool_shoot") {
          const payload = event.payload as PoolShootPayload;
          if (event.fromSlot === online.mySlot && !packet.isReplay) return;
          applyShotLocallyAndBroadcast(payload, false);
          return;
        }
        if (event.kind === "pool_settle") {
          const settle = event.payload as PoolSettlePayload;
          if (settleTimerRef.current !== null) {
            window.clearTimeout(settleTimerRef.current);
            settleTimerRef.current = null;
          }
          setRoom((prev) => ({
            ...prev,
            balls: settle.balls.map((b) => ({ ...b })),
            pocketedOrder: settle.pocketedOrder,
            turn: settle.turn,
            ballInHand: settle.ballInHand,
            isBreakShot: false,
            shotMoving: false,
            statusMessage: settle.statusMessage,
            status: settle.winnerSlot !== null ? "finished" : prev.status,
            winnerSlot: settle.winnerSlot,
            winReason: settle.winReason,
            turnStartedAt: Date.now(),
            serverNow: Date.now(),
            players: prev.players.map((p) => ({
              ...p,
              group: p.slot === 0 ? settle.p1Group : settle.p2Group,
            })),
          }));
          return;
        }
        if (event.kind === "pool_emote") {
          const data = event.payload as { playerId: string; text: string } | null;
          if (data?.text) {
            emoteSeqRef.current += 1;
            setRoom((prev) => ({
              ...prev,
              lastEmote: {
                playerId: data.playerId,
                text: data.text,
                seq: emoteSeqRef.current,
              },
            }));
          }
          return;
        }
        if (event.kind === "pool_cue") {
          const data = event.payload as { cueId?: string } | null;
          if (data?.cueId) {
            cueOverridesRef.current[event.fromSlot] = data.cueId;
            setRoom((prev) => ({
              ...prev,
              players: prev.players.map((p) =>
                p.slot === event.fromSlot ? { ...p, cueId: data.cueId! } : p
              ),
            }));
          }
          return;
        }
        if (event.kind === "pool_aim_hidden") {
          const data = event.payload as { aimHidden?: boolean } | null;
          if (typeof data?.aimHidden === "boolean") {
            aimHiddenRef.current[event.fromSlot] = data.aimHidden;
            setRoom((prev) => ({
              ...prev,
              players: prev.players.map((p) =>
                p.slot === event.fromSlot ? { ...p, aimHidden: data.aimHidden } : p
              ),
            }));
          }
        }
      }
    });
  }, [online, applyShotLocallyAndBroadcast]);

  useEffect(() => {
    return () => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
    };
  }, []);

  const handleSendWs = useCallback(
    (msg: Record<string, unknown>) => {
      const type = String(msg.type || "");
      if (type === "aim_update") {
        online.sendStream("pool_aim", {
          angle: Number(msg.angle || 0),
          powerNorm: Number(msg.powerNorm || 0),
          spin: (msg.spin as PoolSpin) || { x: 0, y: 0 },
        });
        return;
      }
      if (type === "place_cue_ball") {
        online.sendStream("pool_cue_pos", {
          x: Number(msg.x || 0),
          y: Number(msg.y || 0),
        });
        return;
      }
      if (type === "shoot") {
        const cur = roomRef.current;
        const shotSeq = activeShotSeqRef.current + 1;
        const payload: PoolShootPayload = {
          shotSeq,
          shooterSlot: online.mySlot,
          angle: Number(msg.angle || 0),
          powerNorm: Number(msg.powerNorm || 0),
          spin: (msg.spin as PoolSpin) || { x: 0, y: 0 },
          cuePos: (msg.cuePos as { x: number; y: number } | undefined) || null,
          balls: cur.balls.map((b) => ({ ...b })),
          isBreakShot: cur.isBreakShot,
        };
        online.sendMove("pool_shoot", payload);
        applyShotLocallyAndBroadcast(payload, true);
        return;
      }
      if (type === "resign") {
        online.forfeit();
        return;
      }
      if (type === "rematch") {
        online.requestRematch();
        return;
      }
      if (type === "emote") {
        const text = String(msg.text || "");
        const myId = online.me?.id || clientId;
        emoteSeqRef.current += 1;
        setRoom((prev) => ({
          ...prev,
          lastEmote: { playerId: myId, text, seq: emoteSeqRef.current },
        }));
        online.sendMove("pool_emote", { playerId: myId, text });
        return;
      }
      if (type === "toggle_aim_hidden") {
        const aimHidden = Boolean(msg.aimHidden);
        aimHiddenRef.current[online.mySlot] = aimHidden;
        online.sendMove("pool_aim_hidden", { aimHidden });
        return;
      }
      if (type === "select_cue") {
        const cueId = String(msg.cueId || "basic");
        cueOverridesRef.current[online.mySlot] = cueId;
        online.sendMove("pool_cue", { cueId });
      }
    },
    [online, clientId, applyShotLocallyAndBroadcast]
  );

  const onRegisterStream = useCallback(
    (handler: ((pkt: OnlineStreamPacket) => void) | null) => {
      streamHandlerRef.current = handler;
    },
    []
  );

  const effectiveRoom = useMemo(() => room, [room]);

  return (
    <div className="relative h-dvh w-full">
      <PoolGame
        playMode="online"
        difficulty={difficulty}
        playerName={playerName}
        playerAvatar={playerAvatar}
        playerFrameId={playerFrameId}
        botAvatar={oppAvatar}
        localP2Name={oppName}
        clientId={online.me?.id || clientId}
        onlineRoom={effectiveRoom}
        amISpectator={false}
        muted={muted}
        onToggleMute={onToggleMute}
        myCueId={myCueId}
        myThemeId={myThemeId}
        ownedCueIds={ownedCueIds}
        onChangeItems={onChangeItems}
        onSendWs={handleSendWs}
        onRegisterStream={onRegisterStream}
        onExitToSetup={onExit}
        onLeaveOnlineRoom={onExit}
      />
      <div className="pointer-events-none fixed left-1/2 top-1.5 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#c99c62]/40 bg-[#2b1a0e]/88 px-2 py-0.5 text-[#f6ead7] shadow-md backdrop-blur-md">
        <div className="flex items-center gap-1">
          <PlayerAvatar
            name={playerName}
            photoUrl={playerAvatar}
            frameId={playerFrameId}
            size="xs"
            className="!h-5 !w-5"
          />
          <span className="max-w-[54px] truncate text-[10px] font-extrabold">{playerName}</span>
        </div>
        <span className="text-[9px] font-black text-[#d7ab71]">VS</span>
        <div className="flex items-center gap-1">
          <span className="max-w-[48px] truncate text-[10px] font-extrabold text-[#f2cfa0]">
            {oppName}
          </span>
          <PlayerAvatar
            name={oppName}
            photoUrl={oppAvatar}
            frameId={oppFrameId}
            size="xs"
            className="!h-5 !w-5"
          />
        </div>
      </div>
    </div>
  );
}

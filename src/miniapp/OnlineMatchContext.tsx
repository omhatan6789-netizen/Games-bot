import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export interface OnlinePlayerMeta {
  slot: 0 | 1;
  id: string;
  name: string;
  photoUrl: string | null;
  frameId: string | null;
  discId: string | null;
  cueId: string;
  themeId: string;
  connected: boolean;
  rematchReady: boolean;
}

export interface OnlineEventRecord {
  seq: number;
  fromSlot: 0 | 1;
  kind: string;
  payload: unknown;
  nextTurn: 0 | 1;
  serverNow: number;
}

export interface OnlineStreamRecord {
  fromSlot: 0 | 1;
  kind: string;
  payload: unknown;
  serverNow: number;
}

export type OnlinePacket =
  | { type: "event"; event: OnlineEventRecord; isReplay: boolean }
  | { type: "stream"; stream: OnlineStreamRecord }
  | { type: "rematch_start"; seed: number; turn: 0 | 1; yourSlot: 0 | 1 };

export interface OnlineMatchContextValue {
  isOnline: boolean;
  connected: boolean;
  roomId: string | null;
  gameId: string | null;
  status: "connecting" | "waiting" | "playing" | "finished" | "error";
  mySlot: 0 | 1;
  turn: 0 | 1;
  isMyTurn: boolean;
  seed: number;
  me: OnlinePlayerMeta | null;
  opponent: OnlinePlayerMeta | null;
  winnerSlot: 0 | 1 | "draw" | null;
  winReason: string | null;
  error: string | null;
  sendMove: (
    kind: string,
    payload: unknown,
    opts?: { nextTurn?: 0 | 1; state?: Record<string, unknown> }
  ) => void;
  sendStream: (kind: string, payload: unknown) => void;
  sendFinish: (
    winnerSlot: 0 | 1 | "draw",
    winReason?: string,
    state?: Record<string, unknown>
  ) => void;
  requestRematch: () => void;
  forfeit: () => void;
  subscribe: (handler: (packet: OnlinePacket) => void) => () => void;
}

const OFFLINE_CONTEXT: OnlineMatchContextValue = {
  isOnline: false,
  connected: false,
  roomId: null,
  gameId: null,
  status: "playing",
  mySlot: 0,
  turn: 0,
  isMyTurn: true,
  seed: 0,
  me: null,
  opponent: null,
  winnerSlot: null,
  winReason: null,
  error: null,
  sendMove: () => {},
  sendStream: () => {},
  sendFinish: () => {},
  requestRematch: () => {},
  forfeit: () => {},
  subscribe: () => () => {},
};

const OnlineMatchContext = createContext<OnlineMatchContextValue>(OFFLINE_CONTEXT);

export function useOnlineMatch(): OnlineMatchContextValue {
  return useContext(OnlineMatchContext);
}

interface OnlineMatchProviderProps {
  roomId: string;
  gameId: string;
  playerId: string;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  playerDiscId?: string | null;
  playerCueId?: string;
  playerThemeId?: string;
  children: ReactNode;
}

export function OnlineMatchProvider({
  roomId,
  gameId,
  playerId,
  playerName,
  playerAvatar = null,
  playerFrameId = null,
  playerDiscId = null,
  playerCueId = "basic",
  playerThemeId = "classic_blue",
  children,
}: OnlineMatchProviderProps) {
  const [connected, setConnected] = useState(false);
  const [status, setStatus] = useState<OnlineMatchContextValue["status"]>("connecting");
  const [mySlot, setMySlot] = useState<0 | 1>(0);
  const [turn, setTurn] = useState<0 | 1>(0);
  const [seed, setSeed] = useState<number>(1337);
  const [players, setPlayers] = useState<[OnlinePlayerMeta | null, OnlinePlayerMeta | null]>([
    null,
    null,
  ]);
  const [winnerSlot, setWinnerSlot] = useState<0 | 1 | "draw" | null>(null);
  const [winReason, setWinReason] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const queueRef = useRef<string[]>([]);
  const listenersRef = useRef<Set<(packet: OnlinePacket) => void>>(new Set());
  const seenSeqRef = useRef<number>(0);
  const clientSeqRef = useRef<number>(0);
  const closedManuallyRef = useRef(false);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const joinProfileRef = useRef({
    roomId,
    gameId,
    playerId,
    playerName,
    playerAvatar,
    playerFrameId,
    playerDiscId,
    playerCueId,
    playerThemeId,
  });

  joinProfileRef.current = {
    roomId,
    gameId,
    playerId,
    playerName,
    playerAvatar,
    playerFrameId,
    playerDiscId,
    playerCueId,
    playerThemeId,
  };

  const emitPacket = useCallback((packet: OnlinePacket) => {
    listenersRef.current.forEach((fn) => {
      try {
        fn(packet);
      } catch {}
    });
  }, []);

  const rawSend = useCallback((payload: Record<string, unknown>, bufferIfClosed = true) => {
    const serialized = JSON.stringify(payload);
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(serialized);
    } else if (bufferIfClosed) {
      queueRef.current.push(serialized);
      if (queueRef.current.length > 60) {
        queueRef.current.shift();
      }
    }
  }, []);

  useEffect(() => {
    closedManuallyRef.current = false;
    seenSeqRef.current = 0;

    const connect = () => {
      if (closedManuallyRef.current) return;
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const url = `${proto}//${window.location.host}/ws`;
      let ws: WebSocket;
      try {
        ws = new WebSocket(url);
      } catch {
        setStatus("error");
        setError("تعذّر فتح اتصال الأونلاين.");
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        reconnectAttemptRef.current = 0;
        setConnected(true);
        setError(null);
        const p = joinProfileRef.current;
        ws.send(
          JSON.stringify({
            type: "match:join",
            roomId: p.roomId,
            gameId: p.gameId,
            playerId: p.playerId,
            name: p.playerName,
            photoUrl: p.playerAvatar,
            frameId: p.playerFrameId,
            discId: p.playerDiscId,
            cueId: p.playerCueId,
            themeId: p.playerThemeId,
            initData: window.Telegram?.WebApp?.initData || "",
          })
        );
        while (queueRef.current.length > 0 && ws.readyState === WebSocket.OPEN) {
          const item = queueRef.current.shift();
          if (item) ws.send(item);
        }
      };

      ws.onmessage = (evt) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(evt.data));
        } catch {
          return;
        }

        if (msg.type === "match:state") {
          const nextSlot: 0 | 1 = msg.yourSlot === 1 ? 1 : 0;
          setMySlot(nextSlot);
          setStatus((msg.status as OnlineMatchContextValue["status"]) || "waiting");
          setTurn(msg.turn === 1 ? 1 : 0);
          if (typeof msg.seed === "number" && msg.seed > 0) setSeed(msg.seed);
          if (Array.isArray(msg.players)) {
            setPlayers([
              (msg.players[0] as OnlinePlayerMeta | null) || null,
              (msg.players[1] as OnlinePlayerMeta | null) || null,
            ]);
          }
          setWinnerSlot(
            msg.winnerSlot === 0 || msg.winnerSlot === 1 || msg.winnerSlot === "draw"
              ? msg.winnerSlot
              : null
          );
          setWinReason(typeof msg.winReason === "string" ? msg.winReason : null);

          if (Array.isArray(msg.events)) {
            const events = msg.events as OnlineEventRecord[];
            for (const ev of events) {
              if (ev.seq > seenSeqRef.current) {
                seenSeqRef.current = ev.seq;
                if (ev.fromSlot !== nextSlot) {
                  emitPacket({ type: "event", event: ev, isReplay: true });
                }
              }
            }
          }
          return;
        }

        if (msg.type === "match:event") {
          const ev = msg as unknown as OnlineEventRecord;
          if (typeof ev.seq === "number" && ev.seq <= seenSeqRef.current) return;
          if (typeof ev.seq === "number") seenSeqRef.current = ev.seq;
          if (ev.nextTurn === 0 || ev.nextTurn === 1) setTurn(ev.nextTurn);
          emitPacket({ type: "event", event: ev, isReplay: false });
          return;
        }

        if (msg.type === "match:ack") {
          if (typeof msg.seq === "number" && msg.seq > seenSeqRef.current) {
            seenSeqRef.current = msg.seq;
          }
          if (msg.turn === 0 || msg.turn === 1) setTurn(msg.turn);
          return;
        }

        if (msg.type === "match:stream") {
          emitPacket({
            type: "stream",
            stream: {
              fromSlot: msg.fromSlot === 1 ? 1 : 0,
              kind: String(msg.kind || "stream"),
              payload: msg.payload ?? null,
              serverNow: Number(msg.serverNow || Date.now()),
            },
          });
          return;
        }

        if (msg.type === "match:rematch_start") {
          seenSeqRef.current = 0;
          const nextTurn: 0 | 1 = msg.turn === 1 ? 1 : 0;
          const nextSeed = typeof msg.seed === "number" ? msg.seed : 1337;
          const nextSlot: 0 | 1 = msg.yourSlot === 1 ? 1 : 0;
          setSeed(nextSeed);
          setTurn(nextTurn);
          setMySlot(nextSlot);
          setWinnerSlot(null);
          setWinReason(null);
          setStatus("playing");
          emitPacket({
            type: "rematch_start",
            seed: nextSeed,
            turn: nextTurn,
            yourSlot: nextSlot,
          });
          return;
        }

        if (msg.type === "match:error") {
          setStatus("error");
          setError(String(msg.error || "تعذّر الاتصال بالغرفة."));
        }
      };

      ws.onclose = () => {
        wsRef.current = null;
        setConnected(false);
        if (!closedManuallyRef.current) {
          const delay = Math.min(5000, 1000 + reconnectAttemptRef.current * 800);
          reconnectAttemptRef.current += 1;
          reconnectTimerRef.current = window.setTimeout(connect, delay);
        }
      };

      ws.onerror = () => {
        // Reconnection is handled in onclose.
      };
    };

    connect();

    // Keep Render free-tier socket alive from client side as well.
    const pingId = window.setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "match:ping" }));
      }
    }, 22000);

    return () => {
      closedManuallyRef.current = true;
      window.clearInterval(pingId);
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      queueRef.current = [];
      if (wsRef.current) {
        try {
          wsRef.current.send(JSON.stringify({ type: "match:leave" }));
        } catch {}
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [roomId, gameId, emitPacket]);

  const sendMove = useCallback(
    (
      kind: string,
      payload: unknown,
      opts?: { nextTurn?: 0 | 1; state?: Record<string, unknown> }
    ) => {
      clientSeqRef.current += 1;
      if (opts?.nextTurn === 0 || opts?.nextTurn === 1) {
        setTurn(opts.nextTurn);
      }
      rawSend({
        type: "match:move",
        kind,
        payload,
        nextTurn: opts?.nextTurn,
        state: opts?.state,
        clientSeq: clientSeqRef.current,
      });
    },
    [rawSend]
  );

  const sendStream = useCallback(
    (kind: string, payload: unknown) => {
      // Never queue stale high-frequency motion packets while offline.
      rawSend({ type: "match:stream", kind, payload }, false);
    },
    [rawSend]
  );

  const sendFinish = useCallback(
    (winner: 0 | 1 | "draw", reason?: string, state?: Record<string, unknown>) => {
      rawSend({
        type: "match:finish",
        winnerSlot: winner,
        winReason: reason,
        state,
      });
    },
    [rawSend]
  );

  const requestRematch = useCallback(() => {
    rawSend({ type: "match:rematch" });
  }, [rawSend]);

  const forfeit = useCallback(() => {
    rawSend({ type: "match:forfeit" });
  }, [rawSend]);

  const subscribe = useCallback((handler: (packet: OnlinePacket) => void) => {
    listenersRef.current.add(handler);
    return () => {
      listenersRef.current.delete(handler);
    };
  }, []);

  const me = players[mySlot];
  const opponent = players[mySlot === 0 ? 1 : 0];

  const value = useMemo<OnlineMatchContextValue>(
    () => ({
      isOnline: true,
      connected,
      roomId,
      gameId,
      status,
      mySlot,
      turn,
      isMyTurn: status === "playing" && turn === mySlot,
      seed,
      me,
      opponent,
      winnerSlot,
      winReason,
      error,
      sendMove,
      sendStream,
      sendFinish,
      requestRematch,
      forfeit,
      subscribe,
    }),
    [
      connected,
      roomId,
      gameId,
      status,
      mySlot,
      turn,
      seed,
      me,
      opponent,
      winnerSlot,
      winReason,
      error,
      sendMove,
      sendStream,
      sendFinish,
      requestRematch,
      forfeit,
      subscribe,
    ]
  );

  return (
    <OnlineMatchContext.Provider value={value}>{children}</OnlineMatchContext.Provider>
  );
}

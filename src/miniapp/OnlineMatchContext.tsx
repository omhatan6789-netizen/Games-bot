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
import type { ChatPrivacy } from "./types";

export interface OnlinePlayerMeta {
  slot: number;
  id: string;
  name: string;
  photoUrl: string | null;
  bannerUrl?: string | null;
  frameId: string | null;
  discId: string | null;
  cueId: string;
  themeId: string;
  team?: number | null;
  chatPrivacy?: ChatPrivacy;
  connected: boolean;
  rematchReady: boolean;
}

export interface OnlineEventRecord {
  seq: number;
  fromSlot: number;
  kind: string;
  payload: unknown;
  nextTurn: number;
  serverNow: number;
}

export interface OnlineStreamRecord {
  fromSlot: number;
  kind: string;
  payload: unknown;
  serverNow: number;
}

export interface OnlineChatMessage {
  id: string;
  fromSlot: number;
  fromId: string;
  fromName: string;
  fromAvatar: string | null;
  fromFrameId: string | null;
  channel?: "all" | "team";
  team?: number | null;
  text: string;
  ts: number;
}

export type OnlinePacket =
  | { type: "event"; event: OnlineEventRecord; isReplay: boolean }
  | { type: "stream"; stream: OnlineStreamRecord }
  | { type: "rematch_start"; seed: number; turn: number; yourSlot: number };

export interface OnlineMatchContextValue {
  isOnline: boolean;
  connected: boolean;
  roomId: string | null;
  gameId: string | null;
  mode: "1vs1" | "2vs2" | "ffa";
  maxPlayers: number;
  status: "connecting" | "waiting" | "playing" | "finished" | "expired" | "error";
  role: "player" | "spectator";
  isSpectator: boolean;
  spectatorCount: number;
  expiresAt: number | null;
  mySlot: 0 | 1;
  myIndex: number;
  turn: 0 | 1;
  turnIndex: number;
  isMyTurn: boolean;
  seed: number;
  players: Array<OnlinePlayerMeta | null>;
  me: OnlinePlayerMeta | null;
  opponent: OnlinePlayerMeta | null;
  winnerSlot: number | "draw" | null;
  winReason: string | null;
  error: string | null;
  canStartMatch: boolean;
  chatPrivacy: ChatPrivacy;
  chatMessages: OnlineChatMessage[];
  chatError: string | null;
  sendChat: (text: string, channel?: "all" | "team") => void;
  clearChatError: () => void;
  startMatch: () => void;
  sendMove: (
    kind: string,
    payload: unknown,
    opts?: { nextTurn?: number; state?: Record<string, unknown> }
  ) => void;
  sendStream: (kind: string, payload: unknown) => void;
  sendFinish: (
    winnerSlot: number | "draw",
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
  mode: "1vs1",
  maxPlayers: 2,
  status: "playing",
  role: "player",
  isSpectator: false,
  spectatorCount: 0,
  expiresAt: null,
  mySlot: 0,
  myIndex: 0,
  turn: 0,
  turnIndex: 0,
  isMyTurn: true,
  seed: 0,
  players: [],
  me: null,
  opponent: null,
  winnerSlot: null,
  winReason: null,
  error: null,
  canStartMatch: false,
  chatPrivacy: "everyone",
  chatMessages: [],
  chatError: null,
  sendChat: () => {},
  clearChatError: () => {},
  startMatch: () => {},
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
  chatPrivacy?: ChatPrivacy;
  maxPlayers?: number;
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
  chatPrivacy = "everyone",
  maxPlayers: initialMaxPlayers,
  children,
}: OnlineMatchProviderProps) {
  const [connected, setConnected] = useState(false);
  const [status, setStatus] = useState<OnlineMatchContextValue["status"]>("connecting");
  const [role, setRole] = useState<"player" | "spectator">("player");
  const [mode, setMode] = useState<"1vs1" | "2vs2" | "ffa">("1vs1");
  const [maxPlayers, setMaxPlayers] = useState<number>(initialMaxPlayers || 2);
  const [spectatorCount, setSpectatorCount] = useState<number>(0);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [myIndex, setMyIndex] = useState<number>(0);
  const [turnIndex, setTurnIndex] = useState<number>(0);
  const [seed, setSeed] = useState<number>(1337);
  const [players, setPlayers] = useState<Array<OnlinePlayerMeta | null>>([null, null]);
  const [winnerSlot, setWinnerSlot] = useState<number | "draw" | null>(null);
  const [winReason, setWinReason] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<OnlineChatMessage[]>([]);
  const [chatError, setChatError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const queueRef = useRef<string[]>([]);
  const listenersRef = useRef<Set<(packet: OnlinePacket) => void>>(new Set());
  const pendingReplayRef = useRef<OnlinePacket[]>([]);
  const hasReceivedStateRef = useRef(false);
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
    chatPrivacy,
    maxPlayers: initialMaxPlayers,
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
    chatPrivacy,
    maxPlayers: initialMaxPlayers,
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

  // Push live privacy changes to server if connected.
  useEffect(() => {
    if (connected) {
      rawSend({ type: "match:privacy", chatPrivacy }, false);
    }
  }, [chatPrivacy, connected, rawSend]);

  useEffect(() => {
    closedManuallyRef.current = false;
    seenSeqRef.current = 0;
    pendingReplayRef.current = [];
    hasReceivedStateRef.current = false;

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
            chatPrivacy: p.chatPrivacy,
            maxPlayers: p.maxPlayers,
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
          const nextRole = msg.role === "spectator" ? "spectator" : "player";
          const nextSlot = typeof msg.yourSlot === "number" ? msg.yourSlot : 0;
          setRole(nextRole);
          setMyIndex(nextSlot);
          if (msg.mode === "2vs2" || msg.mode === "ffa" || msg.mode === "1vs1") {
            setMode(msg.mode);
          }
          if (typeof msg.maxPlayers === "number" && msg.maxPlayers >= 2) {
            setMaxPlayers(msg.maxPlayers);
          }
          if (typeof msg.spectatorCount === "number") {
            setSpectatorCount(msg.spectatorCount);
          }
          if (typeof msg.expiresAt === "number") {
            setExpiresAt(msg.expiresAt);
          }
          setStatus((msg.status as OnlineMatchContextValue["status"]) || "waiting");
          setTurnIndex(typeof msg.turn === "number" ? msg.turn : 0);
          if (typeof msg.seed === "number" && msg.seed > 0) setSeed(msg.seed);
          if (Array.isArray(msg.players)) {
            setPlayers(msg.players as Array<OnlinePlayerMeta | null>);
          }
          setWinnerSlot(
            msg.winnerSlot === "draw" || typeof msg.winnerSlot === "number"
              ? msg.winnerSlot
              : null
          );
          setWinReason(typeof msg.winReason === "string" ? msg.winReason : null);

          if (Array.isArray(msg.chatHistory)) {
            setChatMessages(msg.chatHistory as OnlineChatMessage[]);
          }

          const isInitialState = !hasReceivedStateRef.current;
          hasReceivedStateRef.current = true;

          if (Array.isArray(msg.events)) {
            const events = msg.events as OnlineEventRecord[];
            for (const ev of events) {
              if (ev.seq > seenSeqRef.current) {
                seenSeqRef.current = ev.seq;
                const shouldInclude =
                  isInitialState ||
                  nextRole === "spectator" ||
                  ev.fromSlot !== nextSlot;
                if (shouldInclude) {
                  const pkt: OnlinePacket = { type: "event", event: ev, isReplay: true };
                  if (listenersRef.current.size > 0) {
                    emitPacket(pkt);
                  } else {
                    pendingReplayRef.current.push(pkt);
                  }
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
          if (typeof ev.nextTurn === "number") setTurnIndex(ev.nextTurn);
          emitPacket({ type: "event", event: ev, isReplay: false });
          return;
        }

        if (msg.type === "match:ack") {
          if (typeof msg.seq === "number" && msg.seq > seenSeqRef.current) {
            seenSeqRef.current = msg.seq;
          }
          if (typeof msg.turn === "number") setTurnIndex(msg.turn);
          return;
        }

        if (msg.type === "match:stream") {
          emitPacket({
            type: "stream",
            stream: {
              fromSlot: typeof msg.fromSlot === "number" ? msg.fromSlot : 0,
              kind: String(msg.kind || "stream"),
              payload: msg.payload ?? null,
              serverNow: Number(msg.serverNow || Date.now()),
            },
          });
          return;
        }

        if (msg.type === "chat:msg" && msg.message) {
          const m = msg.message as OnlineChatMessage;
          setChatMessages((prev) => {
            if (prev.some((x) => x.id === m.id)) return prev;
            return [...prev.slice(-79), m];
          });
          return;
        }

        if (msg.type === "chat:error") {
          setChatError(String(msg.error || "الدردشة مغلقة حالياً."));
          return;
        }

        if (msg.type === "match:rematch_start") {
          seenSeqRef.current = 0;
          pendingReplayRef.current = [];
          const nextTurn = typeof msg.turn === "number" ? msg.turn : 0;
          const nextSeed = typeof msg.seed === "number" ? msg.seed : 1337;
          const nextSlot = typeof msg.yourSlot === "number" ? msg.yourSlot : 0;
          setSeed(nextSeed);
          setTurnIndex(nextTurn);
          setMyIndex(nextSlot);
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

      ws.onerror = () => {};
    };

    connect();

    const handleResume = () => {
      if (closedManuallyRef.current) return;
      if (document.visibilityState === "hidden") return;
      const ws = wsRef.current;
      if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
        if (reconnectTimerRef.current !== null) {
          window.clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = null;
        }
        reconnectAttemptRef.current = 0;
        connect();
      }
    };
    document.addEventListener("visibilitychange", handleResume);
    window.addEventListener("online", handleResume);

    const pingId = window.setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "match:ping" }));
      }
    }, 22000);

    return () => {
      closedManuallyRef.current = true;
      document.removeEventListener("visibilitychange", handleResume);
      window.removeEventListener("online", handleResume);
      window.clearInterval(pingId);
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      queueRef.current = [];
      pendingReplayRef.current = [];
      if (wsRef.current) {
        try {
          wsRef.current.send(JSON.stringify({ type: "match:leave" }));
        } catch {}
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [roomId, gameId, emitPacket]);

  const isSpectator = role === "spectator";

  const sendMove = useCallback(
    (
      kind: string,
      payload: unknown,
      opts?: { nextTurn?: number; state?: Record<string, unknown> }
    ) => {
      if (isSpectator) return;
      clientSeqRef.current += 1;
      if (typeof opts?.nextTurn === "number") {
        setTurnIndex(opts.nextTurn);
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
    [rawSend, isSpectator]
  );

  const sendStream = useCallback(
    (kind: string, payload: unknown) => {
      if (isSpectator) return;
      rawSend({ type: "match:stream", kind, payload }, false);
    },
    [rawSend, isSpectator]
  );

  const sendFinish = useCallback(
    (winner: number | "draw", reason?: string, state?: Record<string, unknown>) => {
      if (isSpectator) return;
      rawSend({
        type: "match:finish",
        winnerSlot: winner,
        winReason: reason,
        state,
      });
    },
    [rawSend, isSpectator]
  );

  const sendChat = useCallback(
    (text: string, channel: "all" | "team" = "all") => {
      if (isSpectator) {
        setChatError("المشاهدون لا يمكنهم إرسال رسائل.");
        return;
      }
      const clean = text.trim();
      if (!clean) return;
      setChatError(null);
      rawSend({
        type: "chat:send",
        text: clean.slice(0, 200),
        channel: channel === "team" && mode === "2vs2" ? "team" : "all",
      });
    },
    [rawSend, isSpectator, mode]
  );

  const clearChatError = useCallback(() => setChatError(null), []);

  const startMatch = useCallback(() => {
    if (isSpectator) return;
    rawSend({ type: "match:start" });
  }, [rawSend, isSpectator]);

  const requestRematch = useCallback(() => {
    if (isSpectator) return;
    rawSend({ type: "match:rematch" });
  }, [rawSend, isSpectator]);

  const forfeit = useCallback(() => {
    if (isSpectator) return;
    rawSend({ type: "match:forfeit" });
  }, [rawSend, isSpectator]);

  const subscribe = useCallback((handler: (packet: OnlinePacket) => void) => {
    listenersRef.current.add(handler);
    if (pendingReplayRef.current.length > 0) {
      const queued = pendingReplayRef.current.splice(0, pendingReplayRef.current.length);
      for (const pkt of queued) {
        try {
          handler(pkt);
        } catch {}
      }
    }
    return () => {
      listenersRef.current.delete(handler);
    };
  }, []);

  const mySlot: 0 | 1 = myIndex === 1 ? 1 : 0;
  const turn: 0 | 1 = turnIndex === 1 ? 1 : 0;
  const me = players[myIndex] || null;
  const opponent =
    players.find((p, idx) => p !== null && idx !== myIndex) || null;
  const activeCount = players.filter(Boolean).length;
  const canStartMatch =
    !isSpectator &&
    status === "waiting" &&
    myIndex === 0 &&
    activeCount >= 2;

  const value = useMemo<OnlineMatchContextValue>(
    () => ({
      isOnline: true,
      connected,
      roomId,
      gameId,
      mode,
      maxPlayers,
      status,
      role,
      isSpectator,
      spectatorCount,
      expiresAt,
      mySlot,
      myIndex,
      turn,
      turnIndex,
      isMyTurn: !isSpectator && status === "playing" && turnIndex === myIndex,
      seed,
      players,
      me,
      opponent,
      winnerSlot,
      winReason,
      error,
      canStartMatch,
      chatPrivacy,
      chatMessages,
      chatError,
      sendChat,
      clearChatError,
      startMatch,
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
      mode,
      maxPlayers,
      status,
      role,
      isSpectator,
      spectatorCount,
      expiresAt,
      mySlot,
      myIndex,
      turn,
      turnIndex,
      seed,
      players,
      me,
      opponent,
      winnerSlot,
      winReason,
      error,
      canStartMatch,
      chatPrivacy,
      chatMessages,
      chatError,
      sendChat,
      clearChatError,
      startMatch,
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

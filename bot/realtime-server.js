import crypto from "node:crypto";
import { WebSocketServer } from "ws";
import { getMatchRoom } from "./inline-games.js";

const VALID_ROOM_ID = /^[a-f0-9]{6,32}$/i;
const VALID_GAME_IDS = new Set([
  "pool",
  "chess",
  "darts",
  "chips",
  "snowball",
  "gravity",
  "connect4",
  "dots",
  "wordguess",
  "numbersort",
  "memory",
  "find",
  "numberguess",
]);

const HEARTBEAT_INTERVAL_MS = 25000;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
const ROOM_IDLE_TTL_MS = 30 * 60 * 1000;
const FINISHED_ROOM_TTL_MS = 10 * 60 * 1000;
const MAX_EVENTS_PER_ROOM = 500;
const MAX_PAYLOAD_BYTES = 256 * 1024;

/** @type {Map<string, any>} */
const rooms = new Map();
/** @type {WeakMap<any, { roomId: string | null; slot: 0 | 1 | null; alive: boolean }>} */
const socketMeta = new WeakMap();

function verifyTelegramInitData(initData) {
  const token = process.env.BOT_TOKEN;
  if (!initData || !token) return null;
  try {
    const params = new URLSearchParams(String(initData));
    const hash = params.get("hash");
    if (!hash) return null;
    params.delete("hash");
    const dataCheckString = [...params.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join("\n");
    const secretKey = crypto.createHmac("sha256", "WebAppData").update(token).digest();
    const calculated = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
    const left = Buffer.from(calculated, "hex");
    const right = Buffer.from(hash, "hex");
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
    const authDate = Number(params.get("auth_date"));
    if (!Number.isFinite(authDate) || Math.abs(Date.now() / 1000 - authDate) > 86400) return null;
    const user = JSON.parse(params.get("user") || "{}");
    return user?.id ? user : null;
  } catch {
    return null;
  }
}

function generateSeed() {
  return crypto.randomBytes(4).readUInt32BE(0) || 1337;
}

function sanitizeString(val, maxLen = 64, fallback = "") {
  if (typeof val !== "string") return fallback;
  return val.trim().slice(0, maxLen) || fallback;
}

function sanitizeUrl(val) {
  if (typeof val !== "string") return null;
  const s = val.trim();
  if (!s) return null;
  // Allow HTTPS/HTTP URLs, local asset paths, or small custom avatar data URLs.
  if (s.startsWith("https://") || s.startsWith("http://") || s.startsWith("/")) {
    return s.slice(0, 512);
  }
  if (s.startsWith("data:image/") && s.length <= 180000) {
    return s;
  }
  return null;
}

function safeSend(ws, payload) {
  if (!ws || ws.readyState !== 1) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {}
}

function serializePlayer(player) {
  if (!player) return null;
  return {
    slot: player.slot,
    id: player.id,
    name: player.name,
    photoUrl: player.photoUrl,
    frameId: player.frameId,
    discId: player.discId,
    cueId: player.cueId,
    themeId: player.themeId,
    connected: Boolean(player.connected),
    rematchReady: Boolean(player.rematchReady),
  };
}

function buildStatePayload(room, yourSlot, includeEvents = false) {
  const payload = {
    type: "match:state",
    roomId: room.roomId,
    gameId: room.gameId,
    status: room.status,
    yourSlot,
    players: [serializePlayer(room.players[0]), serializePlayer(room.players[1])],
    turn: room.turn,
    seed: room.seed,
    seq: room.seq,
    winnerSlot: room.winnerSlot,
    winReason: room.winReason,
    state: room.state,
    serverNow: Date.now(),
  };
  if (includeEvents) {
    payload.events = room.events;
  }
  return payload;
}

function broadcastRoomState(room, includeEvents = false) {
  for (const slot of [0, 1]) {
    const p = room.players[slot];
    if (p?.ws) {
      safeSend(p.ws, buildStatePayload(room, slot, includeEvents));
    }
  }
}

function getOrCreateRoom(roomId, gameId) {
  const key = roomId.toLowerCase();
  let room = rooms.get(key);
  if (!room) {
    room = {
      roomId: key,
      gameId,
      status: "waiting",
      players: [null, null],
      metaCreatorId: null,
      metaOpponentId: null,
      seed: generateSeed(),
      turn: 0,
      starterSlot: 0,
      seq: 0,
      events: [],
      state: null,
      winnerSlot: null,
      winReason: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    rooms.set(key, room);
  }
  return room;
}

function leaveCurrentRoom(ws, markDisconnected = true) {
  const meta = socketMeta.get(ws);
  if (!meta || !meta.roomId) return;
  const room = rooms.get(meta.roomId);
  if (room && meta.slot !== null) {
    const player = room.players[meta.slot];
    if (player && player.ws === ws) {
      player.ws = null;
      if (markDisconnected) {
        player.connected = false;
      }
      room.updatedAt = Date.now();
      broadcastRoomState(room, false);
    }
  }
  meta.roomId = null;
  meta.slot = null;
}

async function handleJoin(ws, msg) {
  const rawRoomId = String(msg.roomId || "").trim().toLowerCase();
  const gameId = String(msg.gameId || "").trim().toLowerCase();
  if (!VALID_ROOM_ID.test(rawRoomId) || !VALID_GAME_IDS.has(gameId)) {
    safeSend(ws, { type: "match:error", error: "بيانات الغرفة غير صالحة." });
    return;
  }

  const verifiedUser = verifyTelegramInitData(msg.initData);
  const playerId = verifiedUser?.id
    ? `tg:${verifiedUser.id}`
    : sanitizeString(String(msg.playerId || ""), 64) || `anon:${crypto.randomBytes(6).toString("hex")}`;
  const numericTgId = verifiedUser?.id ? Number(verifiedUser.id) : 0;

  const fallbackName = verifiedUser
    ? [verifiedUser.first_name, verifiedUser.last_name].filter(Boolean).join(" ").trim() ||
      (verifiedUser.username ? `@${verifiedUser.username}` : "لاعب")
    : "لاعب";
  const name = sanitizeString(msg.name, 48, fallbackName);
  const photoUrl = sanitizeUrl(msg.photoUrl) || sanitizeUrl(verifiedUser?.photo_url);
  const frameId = sanitizeString(msg.frameId, 48) || null;
  const discId = sanitizeString(msg.discId, 48) || null;
  const cueId = sanitizeString(msg.cueId, 48) || "basic";
  const themeId = sanitizeString(msg.themeId, 48) || "classic_blue";

  leaveCurrentRoom(ws, true);

  const room = getOrCreateRoom(rawRoomId, gameId);
  if (room.gameId !== gameId) {
    safeSend(ws, { type: "match:error", error: "الغرفة مخصصة للعبة أخرى." });
    return;
  }

  // Hydrate creator/opponent IDs from inline match record when available.
  if (room.metaCreatorId === null && room.metaOpponentId === null) {
    const dbRoom = await getMatchRoom(rawRoomId).catch(() => null);
    if (dbRoom) {
      room.metaCreatorId = dbRoom.creatorId ? `tg:${dbRoom.creatorId}` : null;
      room.metaOpponentId = dbRoom.opponentId ? `tg:${dbRoom.opponentId}` : null;
    }
  }

  let slot = -1;
  // 1. Reclaim existing slot by matching playerId.
  if (room.players[0]?.id === playerId) slot = 0;
  else if (room.players[1]?.id === playerId) slot = 1;
  // 2. Deterministic slot assignment from inline match creator/opponent.
  else if (room.metaCreatorId && playerId === room.metaCreatorId && !room.players[0]) slot = 0;
  else if (room.metaOpponentId && playerId === room.metaOpponentId && !room.players[1]) slot = 1;
  // 3. First empty slot (prefer slot 0 if creator not reserved).
  else if (!room.players[0] && (!room.metaCreatorId || playerId === room.metaCreatorId)) slot = 0;
  else if (!room.players[1] && (!room.metaOpponentId || playerId === room.metaOpponentId)) slot = 1;
  // 4. Fallback for open rooms / missing chosen_inline_result metadata.
  else if (!room.players[0]) slot = 0;
  else if (!room.players[1]) slot = 1;

  if (slot === -1) {
    // Allow reclaiming disconnected slot in anonymous/local tests if Telegram ID matches.
    if (numericTgId && room.metaCreatorId === `tg:${numericTgId}` && !room.players[0]?.connected) {
      slot = 0;
    } else if (numericTgId && room.metaOpponentId === `tg:${numericTgId}` && !room.players[1]?.connected) {
      slot = 1;
    } else {
      safeSend(ws, { type: "match:error", error: "الغرفة مكتملة بالفعل." });
      return;
    }
  }

  const existing = room.players[slot];
  if (existing?.ws && existing.ws !== ws) {
    try {
      existing.ws.close(1000, "replaced");
    } catch {}
  }

  room.players[slot] = {
    slot,
    id: playerId,
    name,
    photoUrl,
    frameId,
    discId,
    cueId,
    themeId,
    connected: true,
    rematchReady: existing?.rematchReady || false,
    ws,
  };

  socketMeta.set(ws, { roomId: room.roomId, slot, alive: true });
  room.updatedAt = Date.now();

  if (room.players[0] && room.players[1] && room.status === "waiting") {
    room.status = "playing";
    room.turn = room.starterSlot;
  }

  // Send reconnecting/joining player full event replay so state stays 100% synced.
  safeSend(ws, buildStatePayload(room, slot, true));
  const otherSlot = slot === 0 ? 1 : 0;
  const other = room.players[otherSlot];
  if (other?.ws) {
    safeSend(other.ws, buildStatePayload(room, otherSlot, false));
  }
}

function getRoomAndSlot(ws) {
  const meta = socketMeta.get(ws);
  if (!meta?.roomId || meta.slot === null) return null;
  const room = rooms.get(meta.roomId);
  if (!room) return null;
  const player = room.players[meta.slot];
  if (!player || player.ws !== ws) return null;
  return { room, slot: meta.slot, player };
}

function handleMove(ws, msg) {
  const ctx = getRoomAndSlot(ws);
  if (!ctx) return;
  const { room, slot } = ctx;
  if (room.status === "waiting") return;

  const kind = sanitizeString(msg.kind, 48, "move");
  const nextTurn = msg.nextTurn === 0 || msg.nextTurn === 1 ? msg.nextTurn : undefined;

  room.seq += 1;
  room.updatedAt = Date.now();
  if (nextTurn !== undefined) {
    room.turn = nextTurn;
  }
  if (msg.state && typeof msg.state === "object") {
    room.state = msg.state;
  }

  const eventRecord = {
    seq: room.seq,
    fromSlot: slot,
    kind,
    payload: msg.payload ?? null,
    nextTurn: room.turn,
    serverNow: Date.now(),
  };

  room.events.push(eventRecord);
  if (room.events.length > MAX_EVENTS_PER_ROOM) {
    room.events.splice(0, room.events.length - MAX_EVENTS_PER_ROOM);
  }

  safeSend(ws, {
    type: "match:ack",
    seq: room.seq,
    clientSeq: msg.clientSeq ?? null,
    turn: room.turn,
  });

  const other = room.players[slot === 0 ? 1 : 0];
  if (other?.ws) {
    safeSend(other.ws, {
      type: "match:event",
      ...eventRecord,
    });
  }
}

function handleStream(ws, msg) {
  const ctx = getRoomAndSlot(ws);
  if (!ctx) return;
  const { room, slot } = ctx;
  room.updatedAt = Date.now();

  const other = room.players[slot === 0 ? 1 : 0];
  if (!other?.ws) return;

  safeSend(other.ws, {
    type: "match:stream",
    fromSlot: slot,
    kind: sanitizeString(msg.kind, 48, "stream"),
    payload: msg.payload ?? null,
    serverNow: Date.now(),
  });
}

function handleFinish(ws, msg) {
  const ctx = getRoomAndSlot(ws);
  if (!ctx) return;
  const { room } = ctx;
  if (room.status === "finished") return;

  const w = msg.winnerSlot;
  if (w !== 0 && w !== 1 && w !== "draw") return;

  room.status = "finished";
  room.winnerSlot = w;
  room.winReason = sanitizeString(msg.winReason, 80) || null;
  if (msg.state && typeof msg.state === "object") {
    room.state = msg.state;
  }
  room.updatedAt = Date.now();
  broadcastRoomState(room, false);
}

function handleRematch(ws) {
  const ctx = getRoomAndSlot(ws);
  if (!ctx) return;
  const { room, slot } = ctx;
  const player = room.players[slot];
  if (!player) return;

  player.rematchReady = true;
  room.updatedAt = Date.now();

  const p0 = room.players[0];
  const p1 = room.players[1];

  if (p0?.rematchReady && p1?.rematchReady) {
    p0.rematchReady = false;
    p1.rematchReady = false;
    room.starterSlot = room.starterSlot === 0 ? 1 : 0;
    room.turn = room.starterSlot;
    room.seed = generateSeed();
    room.seq = 0;
    room.events = [];
    room.state = null;
    room.winnerSlot = null;
    room.winReason = null;
    room.status = "playing";

    for (const s of [0, 1]) {
      const target = room.players[s];
      if (target?.ws) {
        safeSend(target.ws, {
          type: "match:rematch_start",
          seed: room.seed,
          turn: room.turn,
          yourSlot: s,
        });
      }
    }
  }

  broadcastRoomState(room, false);
}

function handleForfeit(ws) {
  const ctx = getRoomAndSlot(ws);
  if (!ctx) return;
  const { room, slot } = ctx;
  if (room.status === "finished") return;

  room.status = "finished";
  room.winnerSlot = slot === 0 ? 1 : 0;
  room.winReason = "forfeit";
  room.updatedAt = Date.now();
  broadcastRoomState(room, false);
}

export function getRealtimeStats() {
  let activeSockets = 0;
  for (const room of rooms.values()) {
    if (room.players[0]?.connected) activeSockets += 1;
    if (room.players[1]?.connected) activeSockets += 1;
  }
  return {
    rooms: rooms.size,
    activeSockets,
  };
}

export function attachRealtimeServer(httpServer) {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_PAYLOAD_BYTES,
  });

  const handleUpgrade = (req, socket, head) => {
    let pathname = "";
    try {
      const host = req.headers?.host || "localhost";
      pathname = new URL(req.url || "/", `http://${host}`).pathname;
    } catch {
      return;
    }
    if (pathname !== "/ws") return;

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, req);
    });
  };

  httpServer.on("upgrade", handleUpgrade);

  wss.on("connection", (ws) => {
    socketMeta.set(ws, { roomId: null, slot: null, alive: true });

    ws.on("pong", () => {
      const meta = socketMeta.get(ws);
      if (meta) meta.alive = true;
    });

    ws.on("message", (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString("utf8"));
      } catch {
        return;
      }
      if (!msg || typeof msg !== "object" || typeof msg.type !== "string") return;

      switch (msg.type) {
        case "match:join":
          void handleJoin(ws, msg);
          break;
        case "match:move":
          handleMove(ws, msg);
          break;
        case "match:stream":
          handleStream(ws, msg);
          break;
        case "match:finish":
          handleFinish(ws, msg);
          break;
        case "match:rematch":
          handleRematch(ws);
          break;
        case "match:forfeit":
          handleForfeit(ws);
          break;
        case "match:leave":
          leaveCurrentRoom(ws, true);
          break;
        case "match:ping":
          safeSend(ws, { type: "match:pong", serverNow: Date.now() });
          break;
        default:
          break;
      }
    });

    ws.on("close", () => {
      leaveCurrentRoom(ws, true);
    });

    ws.on("error", () => {
      leaveCurrentRoom(ws, true);
    });
  });

  // Render free-tier keep-alive heartbeat (prevents idle proxy disconnects).
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      const meta = socketMeta.get(ws);
      if (!meta) continue;
      if (!meta.alive) {
        leaveCurrentRoom(ws, true);
        try {
          ws.terminate();
        } catch {}
        continue;
      }
      meta.alive = false;
      try {
        ws.ping();
      } catch {}
    }
  }, HEARTBEAT_INTERVAL_MS);
  heartbeat.unref?.();

  // Lightweight memory cleanup for Render 512MB tier.
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [id, room] of rooms.entries()) {
      const anyConnected = Boolean(room.players[0]?.connected || room.players[1]?.connected);
      const idleMs = now - room.updatedAt;
      if (!anyConnected && room.status === "finished" && idleMs > FINISHED_ROOM_TTL_MS) {
        rooms.delete(id);
      } else if (!anyConnected && idleMs > ROOM_IDLE_TTL_MS) {
        rooms.delete(id);
      }
    }
  }, CLEANUP_INTERVAL_MS);
  cleanup.unref?.();

  wss.on("close", () => {
    clearInterval(heartbeat);
    clearInterval(cleanup);
    httpServer.off?.("upgrade", handleUpgrade);
  });

  return wss;
}

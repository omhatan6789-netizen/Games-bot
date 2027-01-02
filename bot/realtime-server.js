import crypto from "node:crypto";
import { WebSocketServer } from "ws";
import { pool } from "./db.js";
import { getMatchRoom, markMatchRoomStatus, ROOM_WAIT_TIMEOUT_MS } from "./inline-games.js";

const VALID_ROOM_ID = /^[a-f0-9]{6,32}$/i;
const VALID_GAME_IDS = new Set([
  "pool",
  "chess",
  "darts",
  "chips",
  "snowball",
  "connect4",
  "dots",
  "wordguess",
  "numbersort",
  "memory",
  "find",
  "numberguess",
  "uno",
  "ultimatexo",
  "battleship",
  "stacktower",
]);

const GAME_DEFAULT_MAX_PLAYERS = {
  wordguess: 8,
  dots: 4,
  memory: 4,
  uno: 4,
};

const HEARTBEAT_INTERVAL_MS = 25000;
const CLEANUP_INTERVAL_MS = 15 * 1000;
const ROOM_IDLE_TTL_MS = 30 * 60 * 1000;
const FINISHED_ROOM_TTL_MS = 10 * 60 * 1000;
const MAX_EVENTS_PER_ROOM = 800;
const MAX_CHAT_HISTORY = 80;
const MAX_PAYLOAD_BYTES = 256 * 1024;

/** @type {Map<string, any>} */
const rooms = new Map();
/** @type {WeakMap<any, { roomId: string | null; slot: number | null; role: "player" | "spectator" | null; alive: boolean }>} */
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

function sanitizePrivacy(val) {
  return val === "none" ? "none" : "everyone";
}

function sanitizeUrl(val) {
  if (typeof val !== "string") return null;
  const s = val.trim();
  if (!s) return null;
  if (s.startsWith("https://") || s.startsWith("http://") || s.startsWith("/")) {
    return s.slice(0, 512);
  }
  if ((s.startsWith("data:image/") || s.startsWith("data:video/")) && s.length <= 220000) {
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
    bannerUrl: player.bannerUrl || null,
    frameId: player.frameId,
    discId: player.discId,
    cueId: player.cueId,
    themeId: player.themeId,
    team: player.team ?? null,
    chatPrivacy: player.chatPrivacy || "everyone",
    connected: Boolean(player.connected),
    rematchReady: Boolean(player.rematchReady),
  };
}

function activePlayerCount(room) {
  return room.players.filter(Boolean).length;
}

function getNextActiveSlot(room, currentSlot) {
  const max = room.maxPlayers;
  for (let offset = 1; offset <= max; offset += 1) {
    const candidate = (currentSlot + offset) % max;
    if (room.players[candidate]) return candidate;
  }
  return currentSlot;
}

function buildStatePayload(room, yourSlot, role = "player", includeEvents = false, opts = null) {
  const payload = {
    type: "match:state",
    roomId: room.roomId,
    gameId: room.gameId,
    mode: room.mode,
    maxPlayers: room.maxPlayers,
    status: room.status,
    role,
    yourSlot,
    players: room.players.map((p) => serializePlayer(p)),
    spectatorCount: room.spectators.length,
    turn: room.turn,
    seed: room.seed,
    seq: room.seq,
    winnerSlot: room.winnerSlot,
    winReason: room.winReason,
    state: room.state,
    expiresAt: room.expiresAt,
    serverNow: Date.now(),
  };
  if (
    room.gameId === "battleship" &&
    role === "player" &&
    room.bs &&
    Array.isArray(room.bs.fleets?.[yourSlot])
  ) {
    payload.privateState = {
      myFleet: room.bs.fleets[yourSlot],
      bsPhase: room.bs.phase,
    };
  }
  if (includeEvents) {
    const canDelta =
      opts &&
      typeof opts.clientSeed === "number" &&
      opts.clientSeed === room.seed &&
      typeof opts.sinceSeq === "number" &&
      opts.sinceSeq > 0 &&
      opts.sinceSeq <= room.seq;
    payload.events = canDelta
      ? room.events.filter((ev) => ev.seq > opts.sinceSeq)
      : room.events;
    const viewerTeam =
      role === "player" && room.players[yourSlot]
        ? room.players[yourSlot].team ?? null
        : null;
    payload.chatHistory = room.chatHistory
      .filter((m) => {
        if (m.channel !== "team") return true;
        if (role !== "player") return false;
        return viewerTeam !== null && m.team !== null && m.team === viewerTeam;
      })
      .slice(-40);
  }
  return payload;
}

function broadcastRoomState(room, includeEvents = false) {
  for (let s = 0; s < room.players.length; s += 1) {
    const p = room.players[s];
    if (p?.ws) {
      safeSend(p.ws, buildStatePayload(room, s, "player", includeEvents));
    }
  }
  for (const spec of room.spectators) {
    if (spec.ws) {
      safeSend(spec.ws, buildStatePayload(room, 0, "spectator", includeEvents));
    }
  }
}

function broadcastToSpectators(room, payload) {
  for (const spec of room.spectators) {
    if (spec.ws) safeSend(spec.ws, payload);
  }
}

function getOrCreateRoom(roomId, gameId, maxPlayers = 2, mode = "1vs1") {
  const key = roomId.toLowerCase();
  let room = rooms.get(key);
  if (!room) {
    const resolvedMax = Math.max(
      2,
      Math.min(8, Number(maxPlayers || GAME_DEFAULT_MAX_PLAYERS[gameId] || 2))
    );
    const resolvedMode =
      mode === "2vs2" ? "2vs2" : resolvedMax > 2 ? "ffa" : "1vs1";
    const now = Date.now();
    room = {
      roomId: key,
      gameId,
      mode: resolvedMode,
      maxPlayers: resolvedMax,
      status: "waiting",
      players: Array.from({ length: resolvedMax }, () => null),
      spectators: [],
      metaCreatorId: null,
      metaCreatorName: null,
      metaOpponentId: null,
      metaParticipants: [],
      seed: generateSeed(),
      turn: 0,
      starterSlot: 0,
      seq: 0,
      events: [],
      chatHistory: [],
      state: null,
      winnerSlot: null,
      winReason: null,
      createdAt: now,
      expiresAt: now + ROOM_WAIT_TIMEOUT_MS,
      updatedAt: now,
    };
    rooms.set(key, room);
  }
  return room;
}

function leaveCurrentRoom(ws, markDisconnected = true) {
  const meta = socketMeta.get(ws);
  if (!meta || !meta.roomId) return;
  const room = rooms.get(meta.roomId);
  if (room) {
    if (meta.role === "spectator") {
      const idx = room.spectators.findIndex((s) => s.ws === ws);
      if (idx !== -1) {
        room.spectators.splice(idx, 1);
        room.updatedAt = Date.now();
        broadcastRoomState(room, false);
      }
    } else if (meta.slot !== null) {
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
  }
  meta.roomId = null;
  meta.slot = null;
  meta.role = null;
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
    : sanitizeString(String(msg.playerId || ""), 64) ||
      `anon:${crypto.randomBytes(6).toString("hex")}`;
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
  const chatPrivacy = sanitizePrivacy(msg.chatPrivacy);

  leaveCurrentRoom(ws, true);

  // Hydrate room metadata from DB before creating in memory.
  const dbRoom = await getMatchRoom(rawRoomId).catch(() => null);
  if (dbRoom && (dbRoom.status === "expired" || dbRoom.status === "cancelled")) {
    safeSend(ws, {
      type: "match:error",
      error:
        dbRoom.status === "expired"
          ? "انتهت مهلة هذه الغرفة (5 دقائق)."
          : "تم إلغاء هذه المباراة.",
    });
    return;
  }

  const requestedMax = Number(dbRoom?.maxPlayers || msg.maxPlayers || GAME_DEFAULT_MAX_PLAYERS[gameId] || 2);
  const requestedMode = dbRoom?.mode || (requestedMax > 2 ? (gameId === "pool" ? "2vs2" : "ffa") : "1vs1");
  const room = getOrCreateRoom(rawRoomId, gameId, requestedMax, requestedMode);

  if (room.gameId !== gameId) {
    safeSend(ws, { type: "match:error", error: "الغرفة مخصصة للعبة أخرى." });
    return;
  }

  if (dbRoom) {
    if (room.metaCreatorId === null) {
      room.metaCreatorId = dbRoom.creatorId ? `tg:${dbRoom.creatorId}` : null;
      room.metaCreatorName =
        dbRoom.creatorName && dbRoom.creatorName !== "صاحب التحدي"
          ? dbRoom.creatorName
          : null;
      room.metaOpponentId = dbRoom.opponentId ? `tg:${dbRoom.opponentId}` : null;
      room.metaParticipants = Array.isArray(dbRoom.participants) ? dbRoom.participants : [];
    }
    // Pre-seat the challenge creator permanently in slot 0 so opponents always enter as player 2 (slot 1)
    if (room.metaCreatorId && !room.players[0]) {
      const numericCreator = Number(dbRoom.creatorId || 0) || null;
      room.players[0] = {
        slot: 0,
        id: room.metaCreatorId,
        tgId: numericCreator,
        name: room.metaCreatorName || "اللاعب 1",
        photoUrl: null,
        bannerUrl: null,
        frameId: null,
        discId: null,
        cueId: "basic",
        themeId: "classic_blue",
        team: room.mode === "2vs2" ? 0 : 0,
        chatPrivacy: "everyone",
        connected: false,
        hasJoinedWs: false,
        rematchReady: false,
        ws: null,
      };
    }
    if (room.status === "waiting") {
      if (dbRoom.expiresAt) {
        room.expiresAt = Math.min(room.expiresAt, Number(dbRoom.expiresAt));
      }
      if (dbRoom.createdAt) {
        room.expiresAt = Math.min(room.expiresAt, Number(dbRoom.createdAt) + ROOM_WAIT_TIMEOUT_MS);
      }
    }
  }

  // Enforce 5-minute expiry on waiting rooms.
  if (room.status === "waiting" && room.expiresAt && Date.now() >= room.expiresAt) {
    room.status = "expired";
    void markMatchRoomStatus(rawRoomId, "expired");
    safeSend(ws, {
      type: "match:error",
      error: "انتهت مهلة هذه الغرفة (5 دقائق).",
    });
    return;
  }

  // 1. Check if player already holds a slot (reconnection / rejoin after reopening Telegram).
  let slot = room.players.findIndex((p) => p && p.id === playerId);
  if (slot === -1 && numericTgId) {
    slot = room.players.findIndex(
      (p) => p && (p.tgId === numericTgId || p.id === `tg:${numericTgId}`)
    );
  }
  if (slot === -1 && numericTgId) {
    if (room.metaCreatorId === `tg:${numericTgId}` && room.players[0] && !room.players[0].connected) {
      slot = 0;
    } else if (
      room.metaOpponentId === `tg:${numericTgId}` &&
      room.players[1] &&
      !room.players[1].connected
    ) {
      slot = 1;
    } else if (Array.isArray(room.metaParticipants)) {
      const mpIdx = room.metaParticipants.findIndex((mp) => Number(mp?.id) === numericTgId);
      if (mpIdx >= 0 && mpIdx < room.players.length && room.players[mpIdx] && !room.players[mpIdx].connected) {
        slot = mpIdx;
      }
    }
  }

  // 2. If room already started (playing/finished) or is full and this is a newcomer -> Spectator mode!
  const isRoomFull = activePlayerCount(room) >= room.maxPlayers;
  const isLiveOrEnded = room.status === "playing" || room.status === "finished";
  if (slot === -1 && (isRoomFull || isLiveOrEnded)) {
    room.spectators = room.spectators.filter((s) => s.id !== playerId && s.ws !== ws);
    room.spectators.push({ id: playerId, name, ws });
    socketMeta.set(ws, { roomId: room.roomId, slot: null, role: "spectator", alive: true });
    room.updatedAt = Date.now();
    safeSend(ws, buildStatePayload(room, 0, "spectator", true));
    broadcastRoomState(room, false);
    return;
  }

  // 3. Assign slot deterministically when waiting.
  if (slot === -1) {
    if (room.metaCreatorId && playerId === room.metaCreatorId && !room.players[0]) {
      slot = 0;
    } else if (
      room.metaOpponentId &&
      playerId === room.metaOpponentId &&
      !room.players[1]
    ) {
      slot = 1;
    } else {
      for (let i = 0; i < room.maxPlayers; i += 1) {
        if (!room.players[i]) {
          // Reserve slot 0 for known challenger so only the challenger sees the Start button.
          if (i === 0 && room.metaCreatorId && playerId !== room.metaCreatorId) {
            continue;
          }
          slot = i;
          break;
        }
      }
      if (slot === -1) {
        slot = room.players.findIndex((p) => !p);
      }
    }
  }

  if (slot === -1) {
    // Fallback spectator.
    room.spectators.push({ id: playerId, name, ws });
    socketMeta.set(ws, { roomId: room.roomId, slot: null, role: "spectator", alive: true });
    safeSend(ws, buildStatePayload(room, 0, "spectator", true));
    return;
  }

  const existing = room.players[slot];
  if (existing?.ws && existing.ws !== ws) {
    try {
      existing.ws.close(1000, "replaced");
    } catch {}
  }

  let bannerUrl = existing?.bannerUrl || null;
  if (verifiedUser?.id && pool) {
    try {
      const bRes = await pool.query(
        `SELECT EXTRACT(EPOCH FROM updated_at)::bigint AS v,
                (LEFT(custom_banner, 11) = 'data:video/') AS is_video
         FROM miniapp_profiles
         WHERE user_id = $1 AND custom_banner IS NOT NULL AND custom_banner <> ''
         LIMIT 1`,
        [String(verifiedUser.id)]
      );
      const row = bRes.rows[0];
      if (row) {
        bannerUrl = `/api/miniapp/player-banner/${verifiedUser.id}?v=${row.v || 1}&t=${row.is_video ? "video" : "img"}`;
      } else {
        bannerUrl = null;
      }
    } catch {}
  }

  const team = room.mode === "2vs2" ? (slot % 2 === 0 ? 0 : 1) : slot;
  room.players[slot] = {
    slot,
    id: playerId,
    tgId: numericTgId || existing?.tgId || null,
    name,
    photoUrl,
    bannerUrl,
    frameId,
    discId,
    cueId,
    themeId,
    team,
    chatPrivacy,
    connected: true,
    hasJoinedWs: true,
    rematchReady: existing?.rematchReady || false,
    ws,
  };

  socketMeta.set(ws, { roomId: room.roomId, slot, role: "player", alive: true });
  room.updatedAt = Date.now();

  const count = activePlayerCount(room);
  const bothJoinedWs =
    room.maxPlayers === 2 &&
    room.players[0]?.hasJoinedWs &&
    room.players[1]?.hasJoinedWs;
  // Only auto-start strict 2-player rooms once BOTH players actually open the room.
  // Multi-player rooms (>2) wait for the challenger (slot 0) to press Start.
  if (room.status === "waiting" && room.maxPlayers === 2 && count >= 2 && bothJoinedWs) {
    room.status = "playing";
    room.turn = room.starterSlot;
    void markMatchRoomStatus(room.roomId, "playing");
  }

  // Send joining player full event replay & chat history.
  safeSend(ws, buildStatePayload(room, slot, "player", true));

  // Notify others (with updated cosmetics, frameId, discId, cueId, presence).
  for (let s = 0; s < room.players.length; s += 1) {
    if (s === slot) continue;
    const other = room.players[s];
    if (other?.ws) {
      safeSend(other.ws, buildStatePayload(room, s, "player", false));
    }
  }
  broadcastToSpectators(room, buildStatePayload(room, 0, "spectator", false));
}

function getRoomAndActor(ws) {
  const meta = socketMeta.get(ws);
  if (!meta?.roomId || meta.role !== "player" || meta.slot === null) return null;
  const room = rooms.get(meta.roomId);
  if (!room) return null;
  const player = room.players[meta.slot];
  if (!player || player.ws !== ws) return null;
  return { room, slot: meta.slot, player };
}

function handleStartMatch(ws) {
  const ctx = getRoomAndActor(ws);
  if (!ctx) return;
  const { room, slot } = ctx;
  if (room.status !== "waiting") return;
  if (slot !== 0) return;
  if (activePlayerCount(room) < 2) return;

  // Compact active players into contiguous seats so turn order & 2v2 teams line up cleanly.
  const active = room.players.filter(Boolean);
  if ((room.gameId === "uno" || room.gameId === "memory") && active.length === 4) {
    room.mode = "2vs2";
    active.forEach((p, idx) => {
      p.team = idx % 2 === 0 ? 0 : 1;
    });
  } else if (room.gameId === "uno" || room.gameId === "memory") {
    room.mode = active.length === 2 ? "1vs1" : "ffa";
    active.forEach((p, idx) => {
      p.team = idx;
    });
  }

  room.status = "playing";
  room.turn = room.starterSlot;
  room.updatedAt = Date.now();
  void markMatchRoomStatus(room.roomId, "playing");
  broadcastRoomState(room, false);
}

const BS_SIZE = 10;
const BS_EXPECTED_FLEET = {
  carrier: { kind: "carrier", len: 5, thick: 2 },
  battleship: { kind: "battleship", len: 5, thick: 1 },
  cruiser: { kind: "cruiser", len: 4, thick: 1 },
  destroyer: { kind: "destroyer", len: 3, thick: 1 },
  boat1: { kind: "boat", len: 2, thick: 1 },
  boat2: { kind: "boat", len: 2, thick: 1 },
};
const BS_FLEET_COUNT = Object.keys(BS_EXPECTED_FLEET).length;

function bsShipDims(s) {
  return s.horizontal ? { rows: s.thick, cols: s.len } : { rows: s.len, cols: s.thick };
}

function bsShipCells(s) {
  const { rows, cols } = bsShipDims(s);
  const cells = [];
  for (let dr = 0; dr < rows; dr += 1) {
    for (let dc = 0; dc < cols; dc += 1) {
      cells.push([s.r + dr, s.c + dc]);
    }
  }
  return cells;
}

function bsEmptyGrid() {
  return Array.from({ length: BS_SIZE }, () => Array(BS_SIZE).fill(0));
}

function bsValidateFleet(raw) {
  if (!Array.isArray(raw) || raw.length !== BS_FLEET_COUNT) return null;
  const seenIds = new Set();
  const occupied = new Set();
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") return null;
    const id = String(item.id || "");
    const spec = BS_EXPECTED_FLEET[id];
    if (!spec || seenIds.has(id)) return null;
    const r = Number(item.r);
    const c = Number(item.c);
    const horizontal = Boolean(item.horizontal);
    if (!Number.isInteger(r) || !Number.isInteger(c)) return null;
    const ship = {
      id,
      kind: spec.kind,
      len: spec.len,
      thick: spec.thick,
      r,
      c,
      horizontal,
    };
    const { rows, cols } = bsShipDims(ship);
    if (r < 0 || c < 0 || r + rows > BS_SIZE || c + cols > BS_SIZE) return null;
    for (const [sr, sc] of bsShipCells(ship)) {
      const k = `${sr},${sc}`;
      if (occupied.has(k)) return null;
      occupied.add(k);
    }
    seenIds.add(id);
    out.push(ship);
  }
  return out.length === BS_FLEET_COUNT ? out : null;
}

function bsEnsureState(room) {
  if (!room.bs) {
    room.bs = {
      phase: "setup",
      fleets: [null, null],
      shots: [bsEmptyGrid(), bsEmptyGrid()],
      sunkCount: [0, 0],
    };
  }
  return room.bs;
}

function bsEmitEventAll(room, fromSlot, kind, payload, nextTurn) {
  room.seq += 1;
  room.updatedAt = Date.now();
  if (typeof nextTurn === "number" && Number.isInteger(nextTurn)) {
    room.turn = nextTurn;
  }
  const eventRecord = {
    seq: room.seq,
    fromSlot,
    kind,
    payload: payload ?? null,
    nextTurn: room.turn,
    echoAll: true,
    serverNow: Date.now(),
  };
  room.events.push(eventRecord);
  if (room.events.length > MAX_EVENTS_PER_ROOM) {
    room.events.splice(0, room.events.length - MAX_EVENTS_PER_ROOM);
  }
  const eventPacket = {
    type: "match:event",
    ...eventRecord,
  };
  for (let s = 0; s < room.players.length; s += 1) {
    const p = room.players[s];
    if (p?.ws) safeSend(p.ws, eventPacket);
  }
  broadcastToSpectators(room, eventPacket);
}

function handleBattleshipMove(room, slot, msg) {
  if (room.status === "expired") return;
  const kind = sanitizeString(msg.kind, 48, "");
  const bs = bsEnsureState(room);

  if (kind === "ready") {
    if (bs.phase !== "setup") return;
    if (slot !== 0 && slot !== 1) return;
    const fleet = bsValidateFleet(msg.payload?.fleet);
    if (!fleet) return;
    bs.fleets[slot] = fleet;
    bsEmitEventAll(room, slot, "bs_ready", { slot }, room.turn);

    if (bs.fleets[0] && bs.fleets[1]) {
      bs.phase = "battle";
      room.status = "playing";
      const starter = room.starterSlot === 1 ? 1 : 0;
      room.turn = starter;
      bsEmitEventAll(room, slot, "battle_start", { turn: starter }, starter);
      broadcastRoomState(room, false);
    }
    return;
  }

  if (kind === "shot") {
    if (bs.phase !== "battle" || room.status !== "playing") return;
    if (slot !== room.turn) return;
    const r = Number(msg.payload?.r);
    const c = Number(msg.payload?.c);
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= BS_SIZE || c < 0 || c >= BS_SIZE) {
      return;
    }
    const opp = slot === 0 ? 1 : 0;
    const oppFleet = bs.fleets[opp];
    if (!oppFleet) return;
    const grid = bs.shots[opp];
    if (grid[r][c] !== 0) return;

    const hitShip = oppFleet.find((s) =>
      bsShipCells(s).some(([sr, sc]) => sr === r && sc === c)
    );

    if (!hitShip) {
      grid[r][c] = 1;
      bsEmitEventAll(
        room,
        slot,
        "shot_result",
        { shooterSlot: slot, r, c, result: "miss", lostAll: false },
        opp
      );
      return;
    }

    grid[r][c] = 2;
    const cells = bsShipCells(hitShip);
    const allHit = cells.every(([sr, sc]) => grid[sr][sc] >= 2);
    let sunkShip = undefined;
    if (allHit) {
      for (const [sr, sc] of cells) grid[sr][sc] = 3;
      sunkShip = {
        id: hitShip.id,
        kind: hitShip.kind,
        len: hitShip.len,
        thick: hitShip.thick,
        r: hitShip.r,
        c: hitShip.c,
        horizontal: hitShip.horizontal,
      };
      bs.sunkCount[slot] += 1;
    }
    const lostAll = allHit && bs.sunkCount[slot] >= BS_FLEET_COUNT;
    bsEmitEventAll(
      room,
      slot,
      "shot_result",
      {
        shooterSlot: slot,
        r,
        c,
        result: allHit ? "sunk" : "hit",
        sunkShip,
        lostAll,
      },
      slot
    );

    if (lostAll) {
      bs.phase = "finished";
      room.status = "finished";
      room.winnerSlot = slot;
      room.winReason = "إغراق كامل الأسطول";
      room.updatedAt = Date.now();
      broadcastRoomState(room, false);
    }
  }
}

function handleMove(ws, msg) {
  const ctx = getRoomAndActor(ws);
  if (!ctx) return;
  const { room, slot } = ctx;
  if (room.gameId === "battleship") {
    handleBattleshipMove(room, slot, msg);
    return;
  }
  if (room.status === "waiting" || room.status === "expired") return;

  const kind = sanitizeString(msg.kind, 48, "move");
  const nextTurn =
    typeof msg.nextTurn === "number" &&
    Number.isInteger(msg.nextTurn) &&
    msg.nextTurn >= 0 &&
    msg.nextTurn < room.maxPlayers
      ? msg.nextTurn
      : undefined;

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

  const eventPacket = {
    type: "match:event",
    ...eventRecord,
  };
  for (let s = 0; s < room.players.length; s += 1) {
    if (s === slot) continue;
    const other = room.players[s];
    if (other?.ws) safeSend(other.ws, eventPacket);
  }
  broadcastToSpectators(room, eventPacket);
}

function handleStream(ws, msg) {
  const ctx = getRoomAndActor(ws);
  if (!ctx) return;
  const { room, slot } = ctx;
  room.updatedAt = Date.now();

  const streamPacket = {
    type: "match:stream",
    fromSlot: slot,
    kind: sanitizeString(msg.kind, 48, "stream"),
    payload: msg.payload ?? null,
    serverNow: Date.now(),
  };

  for (let s = 0; s < room.players.length; s += 1) {
    if (s === slot) continue;
    const other = room.players[s];
    if (other?.ws) safeSend(other.ws, streamPacket);
  }
  broadcastToSpectators(room, streamPacket);
}

function handleChat(ws, msg) {
  const ctx = getRoomAndActor(ws);
  if (!ctx) {
    safeSend(ws, {
      type: "chat:error",
      error: "المشاهدون لا يمكنهم إرسال رسائل في الدردشة.",
    });
    return;
  }
  const { room, slot, player } = ctx;
  const text = sanitizeString(msg.text, 200);
  if (!text) return;

  const isTeamChannel =
    msg.channel === "team" &&
    room.mode === "2vs2" &&
    typeof player.team === "number";
  const channel = isTeamChannel ? "team" : "all";
  const teamVal = isTeamChannel ? player.team : null;

  // Mutual opt-in privacy enforcement: sender must allow everyone.
  if (player.chatPrivacy !== "everyone") {
    safeSend(ws, {
      type: "chat:error",
      error: "فعّل الدردشة على «الجميع» من إعدادات حسابك لإرسال الرسائل.",
    });
    return;
  }

  const others = room.players.filter((p, idx) => {
    if (!p || idx === slot) return false;
    if (isTeamChannel) return p.team === player.team;
    return true;
  });
  const allowedRecipients = others.filter((p) => p.chatPrivacy === "everyone");

  if (others.length > 0 && allowedRecipients.length === 0) {
    safeSend(ws, {
      type: "chat:error",
      error: isTeamChannel
        ? "شريكك أغلق الدردشة من إعدادات حسابه."
        : "الطرف الآخر أغلق الدردشة من إعدادات حسابه.",
    });
    return;
  }

  const chatRecord = {
    id: crypto.randomBytes(6).toString("hex"),
    fromSlot: slot,
    fromId: player.id,
    fromName: player.name,
    fromAvatar: player.photoUrl,
    fromFrameId: player.frameId,
    channel,
    team: teamVal,
    text,
    ts: Date.now(),
  };

  room.chatHistory.push(chatRecord);
  if (room.chatHistory.length > MAX_CHAT_HISTORY) {
    room.chatHistory.splice(0, room.chatHistory.length - MAX_CHAT_HISTORY);
  }
  room.updatedAt = Date.now();

  const pkt = { type: "chat:msg", message: chatRecord };
  safeSend(ws, pkt);
  for (const recipient of allowedRecipients) {
    if (recipient.ws) safeSend(recipient.ws, pkt);
  }
}

function handlePrivacyUpdate(ws, msg) {
  const ctx = getRoomAndActor(ws);
  if (!ctx) return;
  const { room, player } = ctx;
  player.chatPrivacy = sanitizePrivacy(msg.chatPrivacy);
  room.updatedAt = Date.now();
  broadcastRoomState(room, false);
}

function handleFinish(ws, msg) {
  const ctx = getRoomAndActor(ws);
  if (!ctx) return;
  const { room } = ctx;
  if (room.status === "finished") return;

  const w = msg.winnerSlot;
  const validWinner =
    w === "draw" ||
    (typeof w === "number" && Number.isInteger(w) && w >= 0 && w < room.maxPlayers);
  if (!validWinner) return;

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
  const ctx = getRoomAndActor(ws);
  if (!ctx) return;
  const { room, slot } = ctx;
  const player = room.players[slot];
  if (!player) return;

  player.rematchReady = true;
  room.updatedAt = Date.now();

  const active = room.players.filter(Boolean);
  const allReady = active.length >= 2 && active.every((p) => p.rematchReady);

  if (allReady) {
    for (const p of active) p.rematchReady = false;
    room.starterSlot =
      room.gameId === "ultimatexo"
        ? 0
        : getNextActiveSlot(room, room.starterSlot);
    room.turn = room.starterSlot;
    room.seed = generateSeed();
    room.seq = 0;
    room.events = [];
    room.state = null;
    room.bs = null;
    room.winnerSlot = null;
    room.winReason = null;
    room.status = "playing";

    for (const p of active) {
      if (p.ws) {
        safeSend(p.ws, {
          type: "match:rematch_start",
          seed: room.seed,
          turn: room.turn,
          yourSlot: p.slot,
        });
      }
    }
    broadcastToSpectators(room, {
      type: "match:rematch_start",
      seed: room.seed,
      turn: room.turn,
      yourSlot: 0,
    });
  }

  broadcastRoomState(room, false);
}

function handleForfeit(ws) {
  const ctx = getRoomAndActor(ws);
  if (!ctx) return;
  const { room, slot } = ctx;
  if (room.status === "finished") return;

  room.status = "finished";
  if (room.maxPlayers === 2) {
    room.winnerSlot = slot === 0 ? 1 : 0;
  } else {
    const other = room.players.find((p, idx) => p && idx !== slot);
    room.winnerSlot = other ? other.slot : "draw";
  }
  room.winReason = "forfeit";
  room.updatedAt = Date.now();
  broadcastRoomState(room, false);
}

function handleSync(ws, msg) {
  const meta = socketMeta.get(ws);
  if (!meta?.roomId || !meta.role) return;
  const room = rooms.get(meta.roomId);
  if (!room) {
    safeSend(ws, { type: "match:error", error: "انتهت هذه الغرفة أو لم تعد متاحة." });
    return;
  }
  if (room.status === "waiting" && room.expiresAt && Date.now() >= room.expiresAt) {
    room.status = "expired";
    void markMatchRoomStatus(room.roomId, "expired");
    broadcastRoomState(room, false);
    return;
  }
  const slot = meta.role === "player" && meta.slot !== null ? meta.slot : 0;
  const sinceSeq =
    typeof msg.lastSeq === "number" && Number.isFinite(msg.lastSeq) && msg.lastSeq >= 0
      ? Math.floor(msg.lastSeq)
      : null;
  const clientSeed =
    typeof msg.seed === "number" && Number.isFinite(msg.seed) ? msg.seed : null;
  safeSend(ws, buildStatePayload(room, slot, meta.role, true, { sinceSeq, clientSeed }));
}

export function getRealtimeStats() {
  let activeSockets = 0;
  for (const room of rooms.values()) {
    activeSockets += room.players.filter((p) => p?.connected).length;
    activeSockets += room.spectators.length;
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
    socketMeta.set(ws, { roomId: null, slot: null, role: null, alive: true });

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
        case "match:start":
          handleStartMatch(ws);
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
        case "match:privacy":
          handlePrivacyUpdate(ws, msg);
          break;
        case "chat:send":
          handleChat(ws, msg);
          break;
        case "match:sync":
          handleSync(ws, msg);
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

  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [id, room] of rooms.entries()) {
      const anyConnected =
        room.players.some((p) => p?.connected) || room.spectators.length > 0;
      const idleMs = now - room.updatedAt;
      if (room.status === "waiting" && room.expiresAt && now >= room.expiresAt) {
        room.status = "expired";
        void markMatchRoomStatus(id, "expired");
        broadcastRoomState(room, false);
      }
      if (!anyConnected && (room.status === "finished" || room.status === "expired") && idleMs > FINISHED_ROOM_TTL_MS) {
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

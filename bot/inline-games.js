import { randomBytes } from "node:crypto";
import { InlineKeyboard } from "grammy";
import { pool } from "./db.js";
import { DEFAULT_BOT_USERNAME } from "./miniapp-catalog.js";

export const ROOM_WAIT_TIMEOUT_MS = 5 * 60 * 1000;

export const MINIAPP_INLINE_GAMES = [
  { id: "pool", title: "بلياردو", maxPlayers: 2, mode: "1vs1", queryTerms: ["بلياردو", "pool", "8ball", "كرة"] },
  { id: "chess", title: "شطرنج", maxPlayers: 2, mode: "1vs1", queryTerms: ["شطرنج", "chess"] },
  { id: "darts", title: "السهام", maxPlayers: 2, mode: "1vs1", queryTerms: ["السهام", "سهام", "رماية", "darts"] },
  { id: "chips", title: "شيبس", maxPlayers: 2, mode: "1vs1", queryTerms: ["شيبس", "بطاطس", "chips"] },
  { id: "snowball", title: "كرة ثلج", maxPlayers: 2, mode: "1vs1", queryTerms: ["كرة ثلج", "ثلج", "snowball"] },
  { id: "connect4", title: "كونكت فور", maxPlayers: 2, mode: "1vs1", queryTerms: ["كونكت فور", "كونكت", "connect", "connect4"] },
  { id: "dots", title: "نقاط ومربعات", maxPlayers: 4, mode: "ffa", queryTerms: ["نقاط", "مربعات", "dots"] },
  { id: "wordguess", title: "خمن الكلمة", maxPlayers: 8, mode: "ffa", queryTerms: ["خمن الكلمة", "كلمة", "word"] },
  { id: "numbersort", title: "ترتيب الأرقام", maxPlayers: 2, mode: "1vs1", queryTerms: ["ترتيب الارقام", "ترتيب", "ارقام", "numbers"] },
  { id: "memory", title: "تطابق البطاقات", maxPlayers: 4, mode: "ffa", queryTerms: ["تطابق", "بطاقات", "ذاكرة", "memory"] },
  { id: "find", title: "المتشابه", maxPlayers: 2, mode: "1vs1", queryTerms: ["المتشابه", "متشابه", "find", "spot"] },
  { id: "numberguess", title: "خمن الرقم", maxPlayers: 2, mode: "1vs1", queryTerms: ["خمن الرقم", "رقم", "number"] },
  { id: "uno", title: "أونو", maxPlayers: 4, mode: "ffa", queryTerms: ["اونو", "أونو", "uno", "ورق", "كروت"] },
  { id: "ultimatexo", title: "إكس أو المطورة", maxPlayers: 2, mode: "1vs1", queryTerms: ["اكس او", "إكس أو", "المطورة", "ultimate", "xo"] },
  { id: "battleship", title: "معركة السفن", maxPlayers: 2, mode: "1vs1", queryTerms: ["معركة السفن", "سفن", "battleship", "حرب السفن"] },
  { id: "stacktower", title: "برج التوازن", maxPlayers: 2, mode: "1vs1", queryTerms: ["برج التوازن", "برج", "stack", "tower"] },
];

const GAME_BY_ID = new Map(MINIAPP_INLINE_GAMES.map((g) => [g.id, g]));
const matchRooms = new Map();
const pendingInlineCards = new Map();
let expiryTimer = null;

function prunePendingInlineCards(now = Date.now()) {
  if (pendingInlineCards.size < 400) return;
  for (const [k, v] of pendingInlineCards.entries()) {
    if (now - (v?.createdAt || 0) > 30 * 60 * 1000) {
      pendingInlineCards.delete(k);
    }
  }
}

async function resolveCreatorName(api, creatorId, fallback = "") {
  const cleanFallback = String(fallback || "").trim();
  if (cleanFallback && cleanFallback !== "صاحب التحدي") return cleanFallback;
  const uid = Number(creatorId || 0);
  if (!uid) return "اللاعب 1";
  if (api?.getChat) {
    try {
      const chat = await api.getChat(uid);
      const full = [chat?.first_name, chat?.last_name].filter(Boolean).join(" ").trim();
      if (full) return full;
      if (chat?.username) return `@${chat.username}`;
    } catch {}
  }
  if (pool) {
    try {
      const r = await pool.query(
        `SELECT first_name, username FROM users WHERE user_id = $1 LIMIT 1`,
        [uid]
      );
      const row = r.rows[0];
      if (row) {
        const clean = String(row.first_name || "").trim();
        if (clean) return clean;
        if (row.username) return `@${row.username}`;
      }
    } catch {}
  }
  return "اللاعب 1";
}

function normalizeText(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه");
}

function matchesQuranQuery(rawQuery) {
  const query = normalizeText(rawQuery);
  if (!query) return false;
  return ["تفسير", "قران", "القران", "معنى", "معاني", "quran"].some((term) =>
    query.includes(term)
  );
}

function filterMiniAppGames(rawQuery) {
  const query = normalizeText(rawQuery);
  if (!query) return MINIAPP_INLINE_GAMES;
  const exact = MINIAPP_INLINE_GAMES.filter(
    (g) =>
      g.queryTerms.some((t) => normalizeText(t) === query) ||
      normalizeText(g.title) === query ||
      g.id === query
  );
  if (exact.length > 0) return exact;
  return MINIAPP_INLINE_GAMES.filter(
    (g) =>
      g.queryTerms.some((t) => {
        const nt = normalizeText(t);
        return nt.includes(query) || query.includes(nt);
      }) || normalizeText(g.title).includes(query)
  );
}

function isRoomExpired(room, now = Date.now()) {
  if (!room || (room.status !== "waiting" && room.status !== "matched")) return false;
  const expiresAt = Number(room.expiresAt || 0);
  if (expiresAt > 0 && now >= expiresAt) return true;
  const createdAt = Number(room.createdAt || 0);
  if (createdAt > 0 && now - createdAt >= ROOM_WAIT_TIMEOUT_MS) return true;
  return false;
}

function getParticipantsList(room) {
  const creatorId = Number(room?.creatorId || 0);
  const creatorName =
    room?.creatorName && room.creatorName !== "صاحب التحدي"
      ? room.creatorName
      : "اللاعب 1";
  const raw = Array.isArray(room?.participants) ? room.participants : [];
  const list = [];
  if (creatorId) {
    const existingCreator = raw.find((p) => Number(p?.id) === creatorId);
    const name =
      existingCreator?.name && existingCreator.name !== "صاحب التحدي"
        ? existingCreator.name
        : creatorName;
    list.push({ id: creatorId, name });
  }
  for (const p of raw) {
    const pid = Number(p?.id || 0);
    if (!pid) continue;
    if (creatorId && pid === creatorId) continue;
    if (list.some((x) => Number(x.id) === pid)) continue;
    list.push({ id: pid, name: p?.name || "لاعب" });
  }
  if (room?.opponentId && Number(room.opponentId) !== creatorId) {
    const oid = Number(room.opponentId);
    if (!list.some((x) => Number(x.id) === oid)) {
      list.push({ id: oid, name: room.opponentName || "لاعب" });
    }
  }
  return list;
}

function buildRoomKeyboard(gameId, roomId, creatorId = 0, mode = "1vs1", maxPlayers = 2) {
  const safeCreator = Number.isFinite(Number(creatorId)) ? Math.max(0, Math.floor(Number(creatorId))) : 0;
  const modeTag = mode === "2vs2" ? "2v2" : mode === "ffa" ? `f${maxPlayers}` : "1v1";
  return new InlineKeyboard()
    .text("ادخل المباراة", `mg:j:${gameId}:${roomId}:${safeCreator}:${modeTag}`)
    .text("الغاء المباراة", `mg:c:${roomId}:${safeCreator}`);
}

function buildAcceptedKeyboard(botUsername, gameId, roomId, mode = "1vs1", maxPlayers = 2, showJoinMore = false, creatorId = 0) {
  const uname = botUsername || DEFAULT_BOT_USERNAME;
  const kb = new InlineKeyboard();
  if (showJoinMore) {
    const safeCreator = Number.isFinite(Number(creatorId)) ? Math.max(0, Math.floor(Number(creatorId))) : 0;
    const modeTag = mode === "2vs2" ? "2v2" : mode === "ffa" ? `f${maxPlayers}` : "1v1";
    kb.text("انضم للمباراة", `mg:j:${gameId}:${roomId}:${safeCreator}:${modeTag}`).row();
  }
  kb.url(
    showJoinMore ? "دخول الغرفة الآن" : "ادخل المباراة",
    `https://t.me/${uname}?startapp=m_${gameId}_${roomId}`
  );
  return kb;
}

function buildSpectateKeyboard(botUsername, gameId, roomId) {
  const uname = botUsername || DEFAULT_BOT_USERNAME;
  return new InlineKeyboard().url(
    "👁 مشاهدة المباراة",
    `https://t.me/${uname}?startapp=m_${gameId}_${roomId}`
  );
}

export async function ensureInlineMatchesSchema() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS miniapp_matches (
      room_id TEXT PRIMARY KEY,
      game_id TEXT NOT NULL,
      creator_id BIGINT NOT NULL,
      creator_name TEXT NOT NULL,
      opponent_id BIGINT,
      opponent_name TEXT,
      status TEXT NOT NULL DEFAULT 'waiting',
      inline_message_id TEXT,
      mode TEXT NOT NULL DEFAULT '1vs1',
      max_players INTEGER NOT NULL DEFAULT 2,
      participants JSONB NOT NULL DEFAULT '[]'::jsonb,
      expires_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    ALTER TABLE miniapp_matches
    ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT '1vs1',
    ADD COLUMN IF NOT EXISTS max_players INTEGER NOT NULL DEFAULT 2,
    ADD COLUMN IF NOT EXISTS participants JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ
  `);
}

async function saveMatchRoom(room) {
  if (!room.createdAt) room.createdAt = Date.now();
  if (!room.expiresAt && (room.status === "waiting" || room.status === "matched")) {
    room.expiresAt = room.createdAt + ROOM_WAIT_TIMEOUT_MS;
  }
  room.maxPlayers = Math.max(2, Math.min(8, Number(room.maxPlayers || 2)));
  room.mode = room.mode === "2vs2" || room.mode === "ffa" ? room.mode : "1vs1";
  room.participants = getParticipantsList(room);
  matchRooms.set(room.roomId, room);
  if (!pool) return;
  try {
    await pool.query(
      `INSERT INTO miniapp_matches (
         room_id, game_id, creator_id, creator_name, opponent_id, opponent_name,
         status, inline_message_id, mode, max_players, participants, expires_at, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, NOW())
       ON CONFLICT (room_id) DO UPDATE
       SET creator_id = CASE WHEN miniapp_matches.creator_id = 0 AND EXCLUDED.creator_id <> 0 THEN EXCLUDED.creator_id ELSE miniapp_matches.creator_id END,
           creator_name = CASE WHEN miniapp_matches.creator_name = '' OR miniapp_matches.creator_name = 'صاحب التحدي' THEN EXCLUDED.creator_name ELSE miniapp_matches.creator_name END,
           opponent_id = EXCLUDED.opponent_id,
           opponent_name = EXCLUDED.opponent_name,
           status = EXCLUDED.status,
           inline_message_id = COALESCE(EXCLUDED.inline_message_id, miniapp_matches.inline_message_id),
           mode = COALESCE(EXCLUDED.mode, miniapp_matches.mode),
           max_players = GREATEST(miniapp_matches.max_players, EXCLUDED.max_players),
           participants = EXCLUDED.participants,
           expires_at = COALESCE(miniapp_matches.expires_at, EXCLUDED.expires_at),
           updated_at = NOW()`,
      [
        room.roomId,
        room.gameId,
        room.creatorId,
        room.creatorName,
        room.opponentId || null,
        room.opponentName || null,
        room.status,
        room.inlineMessageId || null,
        room.mode,
        room.maxPlayers,
        JSON.stringify(room.participants || []),
        room.expiresAt ? new Date(room.expiresAt).toISOString() : null,
      ]
    );
  } catch (err) {
    console.error("[INLINE] saving match room failed:", err?.message || err);
  }
}

async function loadMatchRoom(roomId) {
  const mem = matchRooms.get(roomId);
  if (mem) return mem;
  if (!pool) return null;
  try {
    const res = await pool.query(
      `SELECT * FROM miniapp_matches WHERE room_id = $1 LIMIT 1`,
      [roomId]
    );
    const row = res.rows[0];
    if (!row) return null;
    const createdAt = row.created_at ? new Date(row.created_at).getTime() : Date.now();
    const expiresAt = row.expires_at
      ? new Date(row.expires_at).getTime()
      : createdAt + ROOM_WAIT_TIMEOUT_MS;
    const room = {
      roomId: row.room_id,
      gameId: row.game_id,
      creatorId: Number(row.creator_id),
      creatorName: row.creator_name,
      opponentId: row.opponent_id ? Number(row.opponent_id) : null,
      opponentName: row.opponent_name || null,
      status: row.status,
      inlineMessageId: row.inline_message_id || null,
      mode: row.mode || "1vs1",
      maxPlayers: Number(row.max_players || 2),
      participants: Array.isArray(row.participants) ? row.participants : [],
      createdAt,
      expiresAt,
    };
    matchRooms.set(roomId, room);
    return room;
  } catch {
    return null;
  }
}

async function editInlineMessageExpired(bot, room) {
  if (!bot?.api || !room?.inlineMessageId) return;
  const gameTitle = GAME_BY_ID.get(room.gameId)?.title || "المباراة";
  const text = `⌛ انتهت مهلة تحدي ${gameTitle}\n\nمرت 5 دقائق دون بدء المباراة، لذا تم إغلاق الغرفة تلقائياً.`;
  try {
    await bot.api.editMessageCaptionInline(room.inlineMessageId, {
      caption: text,
      reply_markup: { inline_keyboard: [] },
    });
  } catch {
    try {
      await bot.api.editMessageTextInline(room.inlineMessageId, text, {
        reply_markup: { inline_keyboard: [] },
      });
    } catch {}
  }
}

export function startInlineMatchExpiryWatcher(bot) {
  if (expiryTimer) clearInterval(expiryTimer);
  expiryTimer = setInterval(async () => {
    const now = Date.now();
    const toExpire = [];
    for (const room of matchRooms.values()) {
      if (isRoomExpired(room, now)) {
        toExpire.push(room);
      }
    }

    if (pool) {
      try {
        const res = await pool.query(
          `UPDATE miniapp_matches
           SET status = 'expired', updated_at = NOW()
           WHERE status IN ('waiting', 'matched')
             AND (
               (expires_at IS NOT NULL AND expires_at <= NOW())
               OR (expires_at IS NULL AND created_at <= NOW() - INTERVAL '5 minutes')
             )
           RETURNING room_id, game_id, inline_message_id`
        );
        for (const row of res.rows) {
          const existing = matchRooms.get(row.room_id);
          if (existing) {
            existing.status = "expired";
            if (!toExpire.includes(existing)) toExpire.push(existing);
          } else {
            toExpire.push({
              roomId: row.room_id,
              gameId: row.game_id,
              inlineMessageId: row.inline_message_id,
              status: "expired",
            });
          }
        }
      } catch {}
    }

    for (const room of toExpire) {
      room.status = "expired";
      matchRooms.set(room.roomId, room);
      await editInlineMessageExpired(bot, room);
    }
  }, 10000);
  expiryTimer.unref?.();
}

export async function getMatchRoom(roomId) {
  const cleanId = String(roomId || "").trim();
  if (!/^[a-f0-9]{6,32}$/i.test(cleanId)) return null;
  const room = await loadMatchRoom(cleanId);
  if (room && isRoomExpired(room)) {
    room.status = "expired";
    await saveMatchRoom(room);
  }
  return room;
}

export async function markMatchRoomStatus(roomId, status) {
  const room = await loadMatchRoom(roomId);
  if (!room) return;
  if (room.status === "expired" || room.status === "cancelled") return;
  room.status = status;
  await saveMatchRoom(room);
}

export async function handleInlineGamesQuery(ctx, quranGame = null) {
  if (!ctx.inlineQuery) return;
  try {
    const rawQuery = ctx.inlineQuery.query || "";
    const results = [];

    if (quranGame && matchesQuranQuery(rawQuery)) {
      const quranResult = await quranGame.createInlineResult();
      if (quranResult) results.push(quranResult);
    }

    const games = filterMiniAppGames(rawQuery);
    const appUrl = (process.env.APP_URL || "").trim().replace(/\/+$/, "");
    const hasHttpsCover = appUrl.startsWith("https://");
    const senderId = Number(ctx.from?.id || 0);
    const senderName =
      [ctx.from?.first_name, ctx.from?.last_name].filter(Boolean).join(" ").trim() ||
      (ctx.from?.username ? `@${ctx.from.username}` : "لاعب");

    const buildCard = (game, mode, maxPlayers, labelSuffix = "") => {
      const roomId = randomBytes(5).toString("hex");
      prunePendingInlineCards();
      pendingInlineCards.set(roomId, {
        roomId,
        gameId: game.id,
        creatorId: senderId,
        creatorName: senderName,
        mode,
        maxPlayers,
        createdAt: Date.now(),
      });
      const playersDesc =
        mode === "2vs2"
          ? "فريقين (2vs2)"
          : game.id === "memory"
            ? "1v1 أو 3 لاعبين أو 2vs2"
            : maxPlayers > 2
              ? `حتى ${maxPlayers} لاعبين`
              : "1 ضد 1";
      const caption = `🎮 تحدي ${game.title}${labelSuffix}\n\n${senderName} يتحدّاك في ${game.title} (${playersDesc})!\n⏳ صلاحية الغرفة 5 دقائق.`;
      const reply_markup = buildRoomKeyboard(game.id, roomId, senderId, mode, maxPlayers);
      const resultId = `mg:${game.id}:${roomId}:${mode === "2vs2" ? "2v2" : mode === "ffa" ? `f${maxPlayers}` : "1v1"}`;

      if (hasHttpsCover) {
        const ext = game.id === "uno" ? "jpg" : "png";
        const photoUrl = `${appUrl}/api/game-cover/${game.id}.${ext}?v=3`;
        return {
          type: "photo",
          id: resultId,
          photo_url: photoUrl,
          thumbnail_url: photoUrl,
          title: `${game.title}${labelSuffix}`,
          description: `${playersDesc} • صلاحية 5 دقائق`,
          caption,
          reply_markup,
        };
      }
      return {
        type: "article",
        id: resultId,
        title: `🎮 ${game.title}${labelSuffix}`,
        description: `${playersDesc} • صلاحية 5 دقائق`,
        input_message_content: { message_text: caption },
        reply_markup,
      };
    };

    for (const game of games) {
      results.push(buildCard(game, game.mode || "1vs1", game.maxPlayers || 2));
      if (game.id === "pool") {
        results.push(buildCard(game, "2vs2", 4, " (2vs2)"));
      }
    }

    if (quranGame && !rawQuery.trim()) {
      const quranResult = await quranGame.createInlineResult().catch(() => null);
      if (quranResult) results.push(quranResult);
    }

    await ctx.answerInlineQuery(results.slice(0, 20), {
      cache_time: 0,
      is_personal: true,
    });
  } catch (error) {
    console.error("Inline games query failed:", error);
    try {
      await ctx.answerInlineQuery([], { cache_time: 0, is_personal: true });
    } catch {}
  }
}

function parseModeTag(tag, game) {
  if (tag === "2v2") return { mode: "2vs2", maxPlayers: 4 };
  if (typeof tag === "string" && /^f\d+$/.test(tag)) {
    const n = Math.max(2, Math.min(8, Number(tag.slice(1))));
    return { mode: "ffa", maxPlayers: n };
  }
  return { mode: game?.mode || "1vs1", maxPlayers: game?.maxPlayers || 2 };
}

export async function handleInlineGameChosen(ctx, quranGame = null) {
  const chosen = ctx.chosenInlineResult;
  if (!chosen?.result_id) return;

  if (chosen.result_id.startsWith("mg:")) {
    const parts = chosen.result_id.split(":");
    const gameId = parts[1];
    const roomId = parts[2];
    const modeTag = parts[3] || "";
    const game = GAME_BY_ID.get(gameId);
    if (!game || !roomId) return;
    const { mode, maxPlayers } = parseModeTag(modeTag, game);
    const creatorId = Number(ctx.from?.id || 0);
    const creatorName =
      [ctx.from?.first_name, ctx.from?.last_name].filter(Boolean).join(" ").trim() ||
      (ctx.from?.username ? `@${ctx.from.username}` : "لاعب");
    const pending = pendingInlineCards.get(roomId);
    pendingInlineCards.delete(roomId);
    const existing = await loadMatchRoom(roomId);
    const now = Date.now();
    const effectiveCreatorId = creatorId || existing?.creatorId || pending?.creatorId || 0;
    const effectiveCreatedAt = existing?.createdAt || now;
    const effectiveExpiresAt = existing?.expiresAt || effectiveCreatedAt + ROOM_WAIT_TIMEOUT_MS;
    const mergedParticipants = getParticipantsList({
      creatorId: effectiveCreatorId,
      creatorName,
      opponentId: existing?.opponentId || null,
      opponentName: existing?.opponentName || null,
      participants: existing?.participants || [],
    });
    await saveMatchRoom({
      roomId,
      gameId,
      creatorId: effectiveCreatorId,
      creatorName,
      opponentId: existing?.opponentId || null,
      opponentName: existing?.opponentName || null,
      status: existing?.status || "waiting",
      inlineMessageId: chosen.inline_message_id || existing?.inlineMessageId || null,
      mode,
      maxPlayers,
      participants: mergedParticipants,
      createdAt: effectiveCreatedAt,
      expiresAt: effectiveExpiresAt,
    });
    return;
  }

  if (!chosen.inline_message_id) return;
  const separator = chosen.result_id.indexOf(":");
  if (separator < 1) return;
  const gameType = chosen.result_id.slice(0, separator);
  const roomId = chosen.result_id.slice(separator + 1);
  if (gameType !== "quran" || !roomId || !quranGame) return;
  await quranGame.handleInlineChosen(ctx, roomId);
}

export async function handleMiniAppMatchCallback(ctx) {
  const data = String(ctx.callbackQuery?.data || "");
  if (!data.startsWith("mg:")) return false;

  const parts = data.split(":");
  const action = parts[1];
  const botUsername = ctx.me?.username || DEFAULT_BOT_USERNAME;
  const clickerId = Number(ctx.from?.id || 0);
  const clickerName =
    [ctx.from?.first_name, ctx.from?.last_name].filter(Boolean).join(" ").trim() ||
    (ctx.from?.username ? `@${ctx.from.username}` : "لاعب");

  const editCardText = async (text, reply_markup = undefined) => {
    try {
      await ctx.editMessageCaption({ caption: text, reply_markup });
      return true;
    } catch {
      try {
        await ctx.editMessageText(text, { reply_markup });
        return true;
      } catch {
        return false;
      }
    }
  };

  if (action === "c" || action === "cancel") {
    const roomId = parts[2];
    const encodedCreatorId = action === "c" ? Number(parts[3] || 0) : 0;
    const room = await loadMatchRoom(roomId);
    const effectiveCreatorId = Number(room?.creatorId || encodedCreatorId || 0);

    if (effectiveCreatorId && effectiveCreatorId !== clickerId) {
      await ctx.answerCallbackQuery({
        text: "فقط من أرسل التحدي يمكنه إلغاء المباراة.",
        show_alert: true,
      });
      return true;
    }
    if (room?.status === "matched" || room?.status === "playing") {
      await ctx.answerCallbackQuery({
        text: "المباراة بدأت بالفعل.",
        show_alert: true,
      });
      return true;
    }
    if (room?.status === "expired") {
      await ctx.answerCallbackQuery({ text: "انتهت مهلة هذه الغرفة.", show_alert: true });
      return true;
    }
    if (room) {
      room.status = "cancelled";
      await saveMatchRoom(room);
    } else if (roomId) {
      await saveMatchRoom({
        roomId,
        gameId: "",
        creatorId: effectiveCreatorId,
        creatorName: clickerName,
        opponentId: null,
        opponentName: null,
        status: "cancelled",
        inlineMessageId: ctx.callbackQuery?.inline_message_id || null,
        createdAt: Date.now(),
        expiresAt: Date.now(),
      });
    }
    const gameTitle = GAME_BY_ID.get(room?.gameId)?.title || "المباراة";
    await ctx.answerCallbackQuery({ text: "تم إلغاء المباراة." });
    await editCardText(`❌ تم إلغاء مباراة ${gameTitle}.`, { inline_keyboard: [] });
    return true;
  }

  if (action === "j" || action === "join") {
    const gameId = parts[2];
    const roomId = parts[3];
    const encodedCreatorId = action === "j" ? Number(parts[4] || 0) : 0;
    const modeTag = action === "j" ? parts[5] || "" : "";
    const game = GAME_BY_ID.get(gameId);
    if (!game || !roomId) {
      await ctx.answerCallbackQuery({ text: "هذه المباراة غير متاحة.", show_alert: true });
      return true;
    }

    const parsed = parseModeTag(modeTag, game);
    let room = await loadMatchRoom(roomId);
    const pending = pendingInlineCards.get(roomId);
    const now = Date.now();
    if (!room) {
      const effectiveCreatorId = encodedCreatorId || pending?.creatorId || 0;
      const realCreatorName = await resolveCreatorName(
        ctx.api,
        effectiveCreatorId,
        pending?.creatorName || ""
      );
      const createdAt = now;
      room = {
        roomId,
        gameId,
        creatorId: effectiveCreatorId,
        creatorName: realCreatorName,
        opponentId: null,
        opponentName: null,
        status: "waiting",
        inlineMessageId: ctx.callbackQuery?.inline_message_id || null,
        mode: pending?.mode || parsed.mode,
        maxPlayers: pending?.maxPlayers || parsed.maxPlayers,
        participants: effectiveCreatorId
          ? [{ id: effectiveCreatorId, name: realCreatorName }]
          : [],
        createdAt,
        expiresAt: createdAt + ROOM_WAIT_TIMEOUT_MS,
      };
      pendingInlineCards.delete(roomId);
    } else {
      if (!room.creatorId && (encodedCreatorId || pending?.creatorId)) {
        room.creatorId = encodedCreatorId || pending.creatorId;
      }
      if (!room.creatorName || room.creatorName === "صاحب التحدي") {
        room.creatorName = await resolveCreatorName(
          ctx.api,
          room.creatorId,
          pending?.creatorName || ""
        );
      }
      // Guarantee creator always occupies slot 0 with real name
      room.participants = getParticipantsList(room);
    }

    if (room.status === "cancelled") {
      await ctx.answerCallbackQuery({ text: "تم إلغاء هذه المباراة.", show_alert: true });
      return true;
    }

    if (room.status === "expired" || isRoomExpired(room, now)) {
      room.status = "expired";
      await saveMatchRoom(room);
      await ctx.answerCallbackQuery({
        text: "انتهت مهلة الغرفة (5 دقائق).",
        show_alert: true,
      });
      await editCardText(
        `⌛ انتهت مهلة تحدي ${game.title}\n\nلم ينضم أي لاعب خلال 5 دقائق، لذا تم إغلاق الغرفة تلقائياً.`,
        { inline_keyboard: [] }
      );
      return true;
    }

    const participants = getParticipantsList(room);
    const alreadyIn = participants.some((p) => Number(p.id) === clickerId);
    const maxPlayers = Math.max(2, Number(room.maxPlayers || parsed.maxPlayers || 2));

    if (alreadyIn) {
      if (participants.length >= 2) {
        await ctx.answerCallbackQuery({
          text: "اكتملت الغرفة! اضغط زر الدخول لبدء اللعب.",
          show_alert: true,
        });
      } else {
        await ctx.answerCallbackQuery({
          text: "انتظر صديقك يضغط «ادخل المباراة» للبدء!",
          show_alert: true,
        });
      }
      return true;
    }

    // Room already started or full -> allow opening in Spectator mode
    if (room.status === "playing" || (room.status === "matched" && participants.length >= maxPlayers)) {
      await ctx.answerCallbackQuery({
        text: "المباراة بدأت! يمكنك الدخول كمتفرج.",
        show_alert: true,
      });
      return true;
    }

    participants.push({ id: clickerId, name: clickerName });
    room.participants = participants;
    if (!room.opponentId && clickerId !== Number(room.creatorId)) {
      room.opponentId = clickerId;
      room.opponentName = clickerName;
    }
    room.status = participants.length >= maxPlayers ? "matched" : "waiting";
    // Never reset expiresAt when another player joins — original 5-minute room timer stays fixed!
    room.inlineMessageId = ctx.callbackQuery?.inline_message_id || room.inlineMessageId || null;
    await saveMatchRoom(room);

    const namesList = participants.map((p, idx) => `${idx + 1}. ${p.name}`).join("\n");
    const isFull = participants.length >= maxPlayers;
    const modeLabel =
      room.mode === "2vs2"
        ? " (2vs2)"
        : maxPlayers > 2
          ? ` (${participants.length}/${maxPlayers})`
          : "";

    if (isFull) {
      await ctx.answerCallbackQuery({
        text: `تم الدخول! اضغط «ادخل المباراة» لبدء ${game.title}.`,
      });
      await editCardText(
        `✅ مباراة ${game.title}${modeLabel} جاهزة!\n\n${namesList}\n\nاضغط «ادخل المباراة» لبدء اللعب (والآخرون يمكنهم المشاهدة).`,
        buildAcceptedKeyboard(botUsername, game.id, roomId, room.mode, maxPlayers, false, room.creatorId)
      );
    } else {
      await ctx.answerCallbackQuery({
        text: `انضممت بنجاح (${participants.length}/${maxPlayers})!`,
      });
      const readyHint =
        participants.length >= 2
          ? "يمكن لآخرين الانضمام، ويمكن لصاحب التحدي الضغط على «ابدأ» داخل الغرفة."
          : "انتظر انضمام لاعب آخر على الأقل للبدء.";
      await editCardText(
        `🎮 غرفة ${game.title}${modeLabel}\n\nاللاعبون:\n${namesList}\n\n${readyHint}`,
        buildAcceptedKeyboard(botUsername, game.id, roomId, room.mode, maxPlayers, true, room.creatorId)
      );
    }
    return true;
  }

  await ctx.answerCallbackQuery();
  return true;
}

export { buildSpectateKeyboard };

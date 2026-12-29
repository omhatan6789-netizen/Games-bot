import { randomBytes } from "node:crypto";
import { InlineKeyboard } from "grammy";
import { pool } from "./db.js";
import { DEFAULT_BOT_USERNAME } from "./miniapp-catalog.js";

export const MINIAPP_INLINE_GAMES = [
  { id: "pool", title: "بلياردو", queryTerms: ["بلياردو", "pool", "8ball", "كرة"] },
  { id: "chess", title: "شطرنج", queryTerms: ["شطرنج", "chess"] },
  { id: "darts", title: "السهام", queryTerms: ["السهام", "سهام", "رماية", "darts"] },
  { id: "chips", title: "شيبس", queryTerms: ["شيبس", "بطاطس", "chips"] },
  { id: "snowball", title: "كرة ثلج", queryTerms: ["كرة ثلج", "ثلج", "snowball"] },
  { id: "gravity", title: "تسلق الجاذبية", queryTerms: ["جاذبية", "تسلق", "gravity"] },
  { id: "connect4", title: "كونكت فور", queryTerms: ["كونكت فور", "كونكت", "connect", "connect4"] },
  { id: "dots", title: "نقاط ومربعات", queryTerms: ["نقاط", "مربعات", "dots"] },
  { id: "wordguess", title: "خمن الكلمة", queryTerms: ["خمن الكلمة", "كلمة", "word"] },
  { id: "numbersort", title: "ترتيب الأرقام", queryTerms: ["ترتيب الارقام", "ترتيب", "ارقام", "numbers"] },
  { id: "memory", title: "تطابق البطاقات", queryTerms: ["تطابق", "بطاقات", "ذاكرة", "memory"] },
  { id: "find", title: "المتشابه", queryTerms: ["المتشابه", "متشابه", "find", "spot"] },
  { id: "numberguess", title: "خمن الرقم", queryTerms: ["خمن الرقم", "رقم", "number"] },
];

const GAME_BY_ID = new Map(MINIAPP_INLINE_GAMES.map((g) => [g.id, g]));
const matchRooms = new Map();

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
  const exact = MINIAPP_INLINE_GAMES.filter((g) =>
    g.queryTerms.some((t) => normalizeText(t) === query) ||
    normalizeText(g.title) === query ||
    g.id === query
  );
  if (exact.length > 0) return exact;
  return MINIAPP_INLINE_GAMES.filter((g) =>
    g.queryTerms.some((t) => {
      const nt = normalizeText(t);
      return nt.includes(query) || query.includes(nt);
    }) ||
    normalizeText(g.title).includes(query)
  );
}

function buildRoomKeyboard(gameId, roomId, creatorId = 0) {
  const safeCreator = Number.isFinite(Number(creatorId)) ? Math.max(0, Math.floor(Number(creatorId))) : 0;
  return new InlineKeyboard()
    .text("ادخل المباراة", `mg:j:${gameId}:${roomId}:${safeCreator}`)
    .text("الغاء المباراة", `mg:c:${roomId}:${safeCreator}`);
}

function buildAcceptedKeyboard(botUsername, gameId, roomId) {
  const uname = botUsername || DEFAULT_BOT_USERNAME;
  return new InlineKeyboard().url(
    "ادخل المباراة",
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
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

async function saveMatchRoom(room) {
  matchRooms.set(room.roomId, room);
  if (!pool) return;
  try {
    await pool.query(
      `INSERT INTO miniapp_matches (room_id, game_id, creator_id, creator_name, opponent_id, opponent_name, status, inline_message_id, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
       ON CONFLICT (room_id) DO UPDATE
       SET creator_id = CASE WHEN miniapp_matches.creator_id = 0 AND EXCLUDED.creator_id <> 0 THEN EXCLUDED.creator_id ELSE miniapp_matches.creator_id END,
           creator_name = CASE WHEN miniapp_matches.creator_name = '' OR miniapp_matches.creator_name = 'صاحب التحدي' THEN EXCLUDED.creator_name ELSE miniapp_matches.creator_name END,
           opponent_id = EXCLUDED.opponent_id,
           opponent_name = EXCLUDED.opponent_name,
           status = EXCLUDED.status,
           inline_message_id = COALESCE(EXCLUDED.inline_message_id, miniapp_matches.inline_message_id),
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
    const room = {
      roomId: row.room_id,
      gameId: row.game_id,
      creatorId: Number(row.creator_id),
      creatorName: row.creator_name,
      opponentId: row.opponent_id ? Number(row.opponent_id) : null,
      opponentName: row.opponent_name || null,
      status: row.status,
      inlineMessageId: row.inline_message_id || null,
    };
    matchRooms.set(roomId, room);
    return room;
  } catch {
    return null;
  }
}

export async function getMatchRoom(roomId) {
  const cleanId = String(roomId || "").trim();
  if (!/^[a-f0-9]{6,32}$/i.test(cleanId)) return null;
  return loadMatchRoom(cleanId);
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

    for (const game of games) {
      const roomId = randomBytes(5).toString("hex");
      const caption = `🎮 تحدي ${game.title}\n\n${senderName} يتحدّاك في لعبة ${game.title}!\nاضغط «ادخل المباراة» لبدء اللعب.`;
      const reply_markup = buildRoomKeyboard(game.id, roomId, senderId);

      if (hasHttpsCover) {
        const photoUrl = `${appUrl}/api/game-cover/${game.id}.png`;
        results.push({
          type: "photo",
          id: `mg:${game.id}:${roomId}`,
          photo_url: photoUrl,
          thumbnail_url: photoUrl,
          title: game.title,
          description: `تحدي صديقك في ${game.title}`,
          caption,
          reply_markup,
        });
      } else {
        results.push({
          type: "article",
          id: `mg:${game.id}:${roomId}`,
          title: `🎮 ${game.title}`,
          description: `تحدي صديقك في ${game.title}`,
          input_message_content: {
            message_text: caption,
          },
          reply_markup,
        });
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

export async function handleInlineGameChosen(ctx, quranGame = null) {
  const chosen = ctx.chosenInlineResult;
  if (!chosen?.result_id) return;

  if (chosen.result_id.startsWith("mg:")) {
    const parts = chosen.result_id.split(":");
    const gameId = parts[1];
    const roomId = parts[2];
    if (!GAME_BY_ID.has(gameId) || !roomId) return;
    const creatorName =
      [ctx.from?.first_name, ctx.from?.last_name].filter(Boolean).join(" ").trim() ||
      (ctx.from?.username ? `@${ctx.from.username}` : "لاعب");
    const existing = await loadMatchRoom(roomId);
    await saveMatchRoom({
      roomId,
      gameId,
      creatorId: Number(ctx.from?.id || existing?.creatorId || 0),
      creatorName,
      opponentId: existing?.opponentId || null,
      opponentName: existing?.opponentName || null,
      status: existing?.status || "waiting",
      inlineMessageId: chosen.inline_message_id || existing?.inlineMessageId || null,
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
    if (room?.status === "matched") {
      await ctx.answerCallbackQuery({
        text: "تم اكتمال المباراة بالفعل.",
        show_alert: true,
      });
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
      });
    }
    const gameTitle = GAME_BY_ID.get(room?.gameId)?.title || "المباراة";
    await ctx.answerCallbackQuery({ text: "تم إلغاء المباراة." });
    await editCardText(`❌ تم إلغاء مباراة ${gameTitle}.`);
    return true;
  }

  if (action === "j" || action === "join") {
    const gameId = parts[2];
    const roomId = parts[3];
    const encodedCreatorId = action === "j" ? Number(parts[4] || 0) : 0;
    const game = GAME_BY_ID.get(gameId);
    if (!game || !roomId) {
      await ctx.answerCallbackQuery({ text: "هذه المباراة غير متاحة.", show_alert: true });
      return true;
    }

    let room = await loadMatchRoom(roomId);
    if (!room) {
      room = {
        roomId,
        gameId,
        creatorId: encodedCreatorId,
        creatorName: "صاحب التحدي",
        opponentId: null,
        opponentName: null,
        status: "waiting",
        inlineMessageId: ctx.callbackQuery?.inline_message_id || null,
      };
    } else if (!room.creatorId && encodedCreatorId) {
      room.creatorId = encodedCreatorId;
    }

    if (room.status === "cancelled") {
      await ctx.answerCallbackQuery({ text: "تم إلغاء هذه المباراة.", show_alert: true });
      return true;
    }

    const effectiveCreatorId = Number(room.creatorId || encodedCreatorId || 0);
    if (effectiveCreatorId && effectiveCreatorId === clickerId) {
      await ctx.answerCallbackQuery({
        text:
          room.status === "matched"
            ? "اكتملت المباراة! اضغط «ادخل المباراة» لبدء اللعب."
            : "انتظر صديقك يضغط «ادخل المباراة» للبدء!",
        show_alert: true,
      });
      return true;
    }

    if (room.status === "matched" && room.opponentId && room.opponentId !== clickerId) {
      await ctx.answerCallbackQuery({
        text: "انضم لاعب آخر بالفعل إلى هذه المباراة.",
        show_alert: true,
      });
      return true;
    }

    room.opponentId = clickerId;
    room.opponentName = clickerName;
    room.status = "matched";
    room.inlineMessageId = ctx.callbackQuery?.inline_message_id || room.inlineMessageId || null;
    await saveMatchRoom(room);

    await ctx.answerCallbackQuery({ text: `تم الدخول! اضغط «ادخل المباراة» لبدء ${game.title}.` });
    await editCardText(
      `✅ مباراة ${game.title} جاهزة!\n\n${room.creatorName} ضد ${room.opponentName}\nاضغط «ادخل المباراة» لبدء اللعب.`,
      buildAcceptedKeyboard(botUsername, game.id, roomId)
    );
    return true;
  }

  await ctx.answerCallbackQuery();
  return true;
}

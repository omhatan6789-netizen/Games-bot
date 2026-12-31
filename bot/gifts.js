import { pool } from "./db.js";
import {
  ALL_CARD_IDS,
  ALL_CUE_IDS,
  ALL_DISC_IDS,
  ALL_FRAME_IDS,
  ITEM_KIND_LABELS_AR,
  getItemLabel,
  getItemPrice,
} from "./miniapp-catalog.js";
import { isVipUser } from "./vip.js";
import { formatWalletForClient } from "./wallet.js";

let schemaReadyPromise = null;

export async function ensureGiftsSchema() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS miniapp_gifts (
      id BIGSERIAL PRIMARY KEY,
      sender_id BIGINT NOT NULL,
      sender_name TEXT NOT NULL,
      sender_username TEXT,
      recipient_id BIGINT NOT NULL,
      kind TEXT NOT NULL,
      item_id TEXT NOT NULL,
      item_name TEXT NOT NULL,
      price INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_miniapp_gifts_recipient
    ON miniapp_gifts (recipient_id, created_at DESC)
  `);
}

async function ensureReady() {
  if (!pool) return false;
  if (!schemaReadyPromise) {
    schemaReadyPromise = ensureGiftsSchema().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  await schemaReadyPromise;
  return true;
}

const VALID_FRAMES_SET = new Set(ALL_FRAME_IDS);
const VALID_DISCS_SET = new Set(ALL_DISC_IDS);
const VALID_CARDS_SET = new Set(ALL_CARD_IDS);
const VALID_CUES_SET = new Set(ALL_CUE_IDS);

function normalizeArray(value, validSet) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const out = [];
  for (const item of value) {
    if (typeof item !== "string" || !validSet.has(item) || seen.has(item)) continue;
    seen.add(item);
    out.push(item);
  }
  return out;
}

function cleanDisplayName(firstName, lastName, username, fallbackId) {
  const full = [firstName, lastName].filter(Boolean).join(" ").trim();
  if (full) return full.slice(0, 80);
  if (username) return `@${String(username).replace(/^@+/, "")}`;
  return `لاعب ${fallbackId}`;
}

/**
 * Resolves a recipient by numeric Telegram ID or @username.
 * Looks in miniapp_profiles, falls back to users table, then Telegram getChat API.
 */
export async function resolveGiftRecipient(query, botToken = process.env.BOT_TOKEN) {
  const raw = String(query || "").trim();
  if (!raw) return null;

  const isNumeric = /^\d{5,15}$/.test(raw);
  const cleanUsername = raw.replace(/^@+/, "").trim();
  const isUsername = !isNumeric && /^[A-Za-z0-9_]{3,32}$/.test(cleanUsername);

  if (!isNumeric && !isUsername) return null;

  if (pool) {
    try {
      if (isNumeric) {
        const res = await pool.query(
          `SELECT user_id, first_name, last_name, username, photo_url
           FROM miniapp_profiles WHERE user_id = $1 LIMIT 1`,
          [raw]
        );
        if (res.rows[0]) {
          const r = res.rows[0];
          return {
            userId: String(r.user_id),
            name: cleanDisplayName(r.first_name, r.last_name, r.username, r.user_id),
            username: r.username || null,
            photoUrl: r.photo_url || null,
          };
        }
      } else {
        const res = await pool.query(
          `SELECT user_id, first_name, last_name, username, photo_url
           FROM miniapp_profiles WHERE LOWER(username) = LOWER($1) LIMIT 1`,
          [cleanUsername]
        );
        if (res.rows[0]) {
          const r = res.rows[0];
          return {
            userId: String(r.user_id),
            name: cleanDisplayName(r.first_name, r.last_name, r.username, r.user_id),
            username: r.username || null,
            photoUrl: r.photo_url || null,
          };
        }
      }
    } catch {}

    // Secondary lookup in bot users table if present
    try {
      if (isNumeric) {
        const res = await pool.query(
          `SELECT user_id, first_name, username FROM users WHERE user_id = $1 LIMIT 1`,
          [raw]
        );
        if (res.rows[0]) {
          const r = res.rows[0];
          return {
            userId: String(r.user_id),
            name: cleanDisplayName(r.first_name, "", r.username, r.user_id),
            username: r.username || null,
            photoUrl: null,
          };
        }
      } else {
        const res = await pool.query(
          `SELECT user_id, first_name, username FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1`,
          [cleanUsername]
        );
        if (res.rows[0]) {
          const r = res.rows[0];
          return {
            userId: String(r.user_id),
            name: cleanDisplayName(r.first_name, "", r.username, r.user_id),
            username: r.username || null,
            photoUrl: null,
          };
        }
      }
    } catch {}
  }

  // Fallback to Telegram Bot API getChat
  if (botToken) {
    try {
      const chatId = isNumeric ? raw : `@${cleanUsername}`;
      const tgRes = await fetch(
        `https://api.telegram.org/bot${botToken}/getChat?chat_id=${encodeURIComponent(chatId)}`
      );
      const tgJson = await tgRes.json();
      if (tgJson?.ok && tgJson?.result?.id && tgJson.result.type === "private") {
        const u = tgJson.result;
        return {
          userId: String(u.id),
          name: cleanDisplayName(u.first_name, u.last_name, u.username, u.id),
          username: u.username || null,
          photoUrl: null,
        };
      }
    } catch {}
  }

  // Allow gifting directly by valid numeric Telegram ID even if not cached yet
  if (isNumeric) {
    return {
      userId: raw,
      name: `حساب #${raw}`,
      username: null,
      photoUrl: null,
    };
  }

  return null;
}

async function notifyGiftRecipient({
  botToken,
  recipientId,
  senderName,
  senderUsername,
  kind,
  itemName,
  previewDataUrl,
}) {
  if (!botToken || !recipientId) return;
  const kindLabel = ITEM_KIND_LABELS_AR[kind] || "عنصر من المتجر";
  const fromLine = senderUsername ? `${senderName} (@${senderUsername})` : senderName;
  const caption =
    kind === "media"
      ? [
          `🎁 وصلتك هدية جديدة!`,
          ``,
          `المرسل: ${fromLine}`,
          `نوع الهدية: ${kindLabel}`,
          `تم تفعيل «${itemName}» على حسابك مدى الحياة! يمكنك الآن وضع خلفيات وصور متحركة وفيديو (حتى 20 ثانية) مجاناً في أي وقت.`,
          ``,
          `افتح الميني آب واذهب إلى خانة «الحساب ← الهدايا» لتجدها.`,
        ].join("\n")
      : [
          `🎁 وصلتك هدية جديدة!`,
          ``,
          `المرسل: ${fromLine}`,
          `نوع الهدية: ${kindLabel}`,
          `الاسم: ${itemName}`,
          ``,
          `افتح الميني آب واذهب إلى خانة «الحساب ← الهدايا» أو «المقتنيات» لتجدها مضافة لحسابك.`,
        ].join("\n");

  const appUrl = (process.env.APP_URL || "").trim();
  const replyMarkup = appUrl.startsWith("https://")
    ? {
        inline_keyboard: [[{ text: "🎁 فتح الميني آب", web_app: { url: appUrl } }]],
      }
    : undefined;

  // Try sendPhoto when a small validated preview image data URL is supplied
  if (
    typeof previewDataUrl === "string" &&
    previewDataUrl.length < 300_000 &&
    /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(previewDataUrl)
  ) {
    try {
      const m = previewDataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/);
      if (m) {
        const mime = m[1] === "image/jpg" ? "image/jpeg" : m[1];
        const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
        const buf = Buffer.from(m[2], "base64");
        const form = new FormData();
        form.append("chat_id", String(recipientId));
        form.append("caption", caption);
        if (replyMarkup) form.append("reply_markup", JSON.stringify(replyMarkup));
        form.append("photo", new Blob([buf], { type: mime }), `gift.${ext}`);
        const res = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
          method: "POST",
          body: form,
        });
        const json = await res.json();
        if (json?.ok) return;
      }
    } catch {}
  }

  // Fallback to clean text message
  try {
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: String(recipientId),
        text: caption,
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      }),
    });
  } catch {}
}

export async function checkRecipientOwnsItem(recipientId, kind, itemId) {
  const rid = String(recipientId || "").trim();
  if (!rid || !kind || !itemId) return { owned: false, isVip: false };
  const isVip = await isVipUser(rid);
  if (isVip) return { owned: true, isVip: true };
  if (!pool) return { owned: false, isVip: false };

  try {
    const res = await pool.query(
      `SELECT owned_frames, owned_discs, owned_cards, owned_cues, media_unlocked
       FROM miniapp_wallets WHERE user_id = $1 LIMIT 1`,
      [rid]
    );
    const row = res.rows[0];
    if (!row) return { owned: false, isVip: false };
    if (kind === "media") return { owned: Boolean(row.media_unlocked), isVip: false };
    if (kind === "frame") {
      return { owned: normalizeArray(row.owned_frames, VALID_FRAMES_SET).includes(itemId), isVip: false };
    }
    if (kind === "disc") {
      return { owned: normalizeArray(row.owned_discs, VALID_DISCS_SET).includes(itemId), isVip: false };
    }
    if (kind === "card") {
      return { owned: normalizeArray(row.owned_cards, VALID_CARDS_SET).includes(itemId), isVip: false };
    }
    if (kind === "cue") {
      return { owned: normalizeArray(row.owned_cues, VALID_CUES_SET).includes(itemId), isVip: false };
    }
  } catch {}
  return { owned: false, isVip: false };
}

export async function sendGift({
  sender,
  recipientQuery,
  kind,
  itemId,
  itemName = "",
  previewDataUrl = null,
  botToken = process.env.BOT_TOKEN,
}) {
  if (!sender?.id) {
    return { ok: false, error: "يرجى فتح التطبيق من داخل تيليجرام.", status: 401 };
  }
  const price = getItemPrice(kind, itemId);
  if (
    price === null ||
    (kind === "cue" && itemId === "basic") ||
    (kind === "card" && itemId === "cat_default")
  ) {
    return { ok: false, error: "لا يمكن إهداء هذا العنصر.", status: 400 };
  }
  if (!(await ensureReady())) {
    return { ok: false, error: "قاعدة البيانات غير متصلة حالياً.", status: 503 };
  }

  const recipient = await resolveGiftRecipient(recipientQuery, botToken);
  if (!recipient) {
    return {
      ok: false,
      error: "لم نتمكن من العثور على الحساب. تأكد من كتابة الآيدي أو اليوزر بشكل صحيح.",
      status: 404,
    };
  }
  if (String(recipient.userId) === String(sender.id)) {
    return { ok: false, error: "لا يمكنك إهداء نفسك، استخدم زر الشراء.", status: 400 };
  }

  const senderId = String(sender.id);
  const recipientId = String(recipient.userId);
  const vip = await isVipUser(senderId);
  const senderName = cleanDisplayName(sender.first_name, sender.last_name, sender.username, senderId);
  const label = getItemLabel(kind, itemId, itemName);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query(
      `INSERT INTO miniapp_wallets (user_id) VALUES ($1), ($2) ON CONFLICT (user_id) DO NOTHING`,
      [senderId, recipientId]
    );

    // Lock in deterministic order to avoid deadlocks
    const [firstId, secondId] = BigInt(senderId) < BigInt(recipientId) ? [senderId, recipientId] : [recipientId, senderId];
    await client.query(`SELECT user_id FROM miniapp_wallets WHERE user_id = $1 FOR UPDATE`, [firstId]);
    await client.query(`SELECT user_id FROM miniapp_wallets WHERE user_id = $1 FOR UPDATE`, [secondId]);

    const senderRes = await client.query(`SELECT * FROM miniapp_wallets WHERE user_id = $1`, [senderId]);
    const recipientRes = await client.query(`SELECT * FROM miniapp_wallets WHERE user_id = $1`, [recipientId]);
    const senderRow = senderRes.rows[0];
    const recipientRow = recipientRes.rows[0];

    const senderCoins = Math.max(0, Number(senderRow?.coins ?? 0));
    if (!vip && senderCoins < price) {
      await client.query("ROLLBACK");
      return {
        ok: false,
        error: `رصيدك غير كافٍ لإهداء «${label}» (${price} عملة).`,
        status: 400,
      };
    }

    // Prevent duplicate gifting: block if recipient is VIP or already owns this item/subscription.
    const recipientVip = await isVipUser(recipientId);
    if (recipientVip) {
      await client.query("ROLLBACK");
      return {
        ok: false,
        alreadyOwned: true,
        error: `${recipient.name} لديه حساب VIP ويملك جميع الأغراض والاشتراك بالفعل.`,
        status: 409,
      };
    }

    if (kind === "media") {
      if (recipientRow?.media_unlocked) {
        await client.query("ROLLBACK");
        return {
          ok: false,
          alreadyOwned: true,
          error: `${recipient.name} مفعّل لديه اشتراك الخلفيات والفيديو بالفعل.`,
          status: 409,
        };
      }
      await client.query(
        `UPDATE miniapp_wallets SET media_unlocked = TRUE, updated_at = NOW() WHERE user_id = $1`,
        [recipientId]
      );
    } else if (kind === "frame") {
      const owned = normalizeArray(recipientRow?.owned_frames, VALID_FRAMES_SET);
      if (owned.includes(itemId)) {
        await client.query("ROLLBACK");
        return {
          ok: false,
          alreadyOwned: true,
          error: `${recipient.name} معه هذا الغرض بالفعل.`,
          status: 409,
        };
      }
      await client.query(
        `UPDATE miniapp_wallets SET owned_frames = $2::jsonb, updated_at = NOW() WHERE user_id = $1`,
        [recipientId, JSON.stringify([...owned, itemId])]
      );
    } else if (kind === "disc") {
      const owned = normalizeArray(recipientRow?.owned_discs, VALID_DISCS_SET);
      if (owned.includes(itemId)) {
        await client.query("ROLLBACK");
        return {
          ok: false,
          alreadyOwned: true,
          error: `${recipient.name} معه هذا الغرض بالفعل.`,
          status: 409,
        };
      }
      await client.query(
        `UPDATE miniapp_wallets SET owned_discs = $2::jsonb, updated_at = NOW() WHERE user_id = $1`,
        [recipientId, JSON.stringify([...owned, itemId])]
      );
    } else if (kind === "card") {
      const owned = normalizeArray(recipientRow?.owned_cards, VALID_CARDS_SET);
      if (owned.includes(itemId)) {
        await client.query("ROLLBACK");
        return {
          ok: false,
          alreadyOwned: true,
          error: `${recipient.name} معه هذا الغرض بالفعل.`,
          status: 409,
        };
      }
      const nextOwned = owned.includes("cat_default")
        ? [...owned, itemId]
        : ["cat_default", ...owned, itemId];
      await client.query(
        `UPDATE miniapp_wallets SET owned_cards = $2::jsonb, updated_at = NOW() WHERE user_id = $1`,
        [recipientId, JSON.stringify(nextOwned)]
      );
    } else if (kind === "cue") {
      const owned = normalizeArray(recipientRow?.owned_cues, VALID_CUES_SET);
      if (owned.includes(itemId)) {
        await client.query("ROLLBACK");
        return {
          ok: false,
          alreadyOwned: true,
          error: `${recipient.name} معه هذا الغرض بالفعل.`,
          status: 409,
        };
      }
      const nextOwned = owned.includes("basic") ? [...owned, itemId] : ["basic", ...owned, itemId];
      await client.query(
        `UPDATE miniapp_wallets SET owned_cues = $2::jsonb, updated_at = NOW() WHERE user_id = $1`,
        [recipientId, JSON.stringify(nextOwned)]
      );
    }

    // Deduct coins from sender unless VIP
    const updatedSenderRes = await client.query(
      `UPDATE miniapp_wallets
       SET coins = CASE WHEN $3 THEN coins ELSE coins - $2 END,
           updated_at = NOW()
       WHERE user_id = $1
       RETURNING *`,
      [senderId, price, vip]
    );

    const giftRes = await client.query(
      `INSERT INTO miniapp_gifts (sender_id, sender_name, sender_username, recipient_id, kind, item_id, item_name, price)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, sender_id, sender_name, sender_username, kind, item_id, item_name, price, created_at`,
      [senderId, senderName, sender.username || null, recipientId, kind, itemId, label, price]
    );

    await client.query("COMMIT");

    const updatedWallet = await formatWalletForClient(senderId, updatedSenderRes.rows[0]);

    // Fire-and-forget Telegram notification to recipient
    void notifyGiftRecipient({
      botToken,
      recipientId,
      senderName,
      senderUsername: sender.username || null,
      kind,
      itemName: label,
      previewDataUrl,
    });

    return {
      ok: true,
      recipient,
      gift: giftRes.rows[0],
      wallet: updatedWallet,
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("[GIFTS] sendGift failed:", err?.message || err);
    return { ok: false, error: "حدث خطأ أثناء إرسال الهدية.", status: 500 };
  } finally {
    client.release();
  }
}

export async function getUserGifts(userId) {
  if (!userId || !(await ensureReady())) return [];
  const res = await pool.query(
    `SELECT id, sender_id, sender_name, sender_username, kind, item_id, item_name, price, created_at
     FROM miniapp_gifts
     WHERE recipient_id = $1
     ORDER BY created_at DESC
     LIMIT 60`,
    [String(userId)]
  );
  return res.rows.map((r) => ({
    id: String(r.id),
    senderId: String(r.sender_id),
    senderName: r.sender_name,
    senderUsername: r.sender_username || null,
    kind: r.kind,
    itemId: r.item_id,
    itemName: r.item_name,
    price: Number(r.price || 0),
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  }));
}

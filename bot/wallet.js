import { pool } from "./db.js";
import {
  ALL_CARD_IDS,
  ALL_CUE_IDS,
  ALL_DISC_IDS,
  ALL_FRAME_IDS,
  MATCH_WIN_COINS,
  MEDIA_UNLOCK_PRICE,
  VALID_THEME_IDS,
  getItemPrice,
  isVipInfiniteUser,
} from "./miniapp-catalog.js";
import { ensureVipLoaded, isVipUser } from "./vip.js";

function normalizeStringArray(value, validSet = null) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const out = [];
  for (const item of value) {
    if (typeof item !== "string" || !item) continue;
    if (validSet && !validSet.has(item)) continue;
    if (!seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

const VALID_FRAMES_SET = new Set(ALL_FRAME_IDS);
const VALID_DISCS_SET = new Set(ALL_DISC_IDS);
const VALID_CARDS_SET = new Set(ALL_CARD_IDS);
const VALID_CUES_SET = new Set(ALL_CUE_IDS);

function formatWalletRow(userId, row) {
  const isInfinite = isVipInfiniteUser(userId);
  const ownedFrames = isInfinite
    ? [...ALL_FRAME_IDS]
    : normalizeStringArray(row?.owned_frames, VALID_FRAMES_SET);
  const ownedDiscs = isInfinite
    ? [...ALL_DISC_IDS]
    : normalizeStringArray(row?.owned_discs, VALID_DISCS_SET);
  const rawCards = normalizeStringArray(row?.owned_cards, VALID_CARDS_SET);
  const ownedCards = isInfinite
    ? [...ALL_CARD_IDS]
    : rawCards.includes("cat_default")
      ? rawCards
      : ["cat_default", ...rawCards];
  const rawCues = normalizeStringArray(row?.owned_cues, VALID_CUES_SET);
  const ownedCues = isInfinite
    ? [...ALL_CUE_IDS]
    : rawCues.includes("basic")
      ? rawCues
      : ["basic", ...rawCues];

  const equippedFrameId =
    typeof row?.equipped_frame_id === "string" && VALID_FRAMES_SET.has(row.equipped_frame_id)
      ? row.equipped_frame_id
      : null;
  const equippedDiscId =
    typeof row?.equipped_disc_id === "string" && VALID_DISCS_SET.has(row.equipped_disc_id)
      ? row.equipped_disc_id
      : null;
  const equippedCardId =
    typeof row?.equipped_card_id === "string" &&
    VALID_CARDS_SET.has(row.equipped_card_id) &&
    ownedCards.includes(row.equipped_card_id)
      ? row.equipped_card_id
      : "cat_default";
  const equippedCueId =
    typeof row?.equipped_cue_id === "string" &&
    VALID_CUES_SET.has(row.equipped_cue_id) &&
    ownedCues.includes(row.equipped_cue_id)
      ? row.equipped_cue_id
      : "basic";
  const equippedThemeId =
    typeof row?.equipped_theme_id === "string" && VALID_THEME_IDS.has(row.equipped_theme_id)
      ? row.equipped_theme_id
      : "classic_blue";

  return {
    userId: String(userId),
    coins: isInfinite ? 0 : Math.max(0, Number(row?.coins ?? 0)),
    isInfinite,
    mediaUnlocked: Boolean(isInfinite || row?.media_unlocked),
    ownedFrames,
    equippedFrameId,
    ownedDiscs,
    equippedDiscId,
    ownedCards,
    equippedCardId,
    ownedCues,
    equippedCueId,
    equippedThemeId,
  };
}

let schemaReadyPromise = null;

export async function ensureWalletSchema() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS miniapp_wallets (
      user_id BIGINT PRIMARY KEY,
      coins INTEGER NOT NULL DEFAULT 0,
      owned_frames JSONB NOT NULL DEFAULT '[]'::jsonb,
      equipped_frame_id TEXT,
      owned_discs JSONB NOT NULL DEFAULT '[]'::jsonb,
      equipped_disc_id TEXT,
      owned_cards JSONB NOT NULL DEFAULT '["cat_default"]'::jsonb,
      equipped_card_id TEXT NOT NULL DEFAULT 'cat_default',
      owned_cues JSONB NOT NULL DEFAULT '["basic"]'::jsonb,
      equipped_cue_id TEXT NOT NULL DEFAULT 'basic',
      equipped_theme_id TEXT NOT NULL DEFAULT 'classic_blue',
      media_unlocked BOOLEAN NOT NULL DEFAULT FALSE,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    ALTER TABLE miniapp_wallets
    ADD COLUMN IF NOT EXISTS media_unlocked BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS owned_cards JSONB NOT NULL DEFAULT '["cat_default"]'::jsonb,
    ADD COLUMN IF NOT EXISTS equipped_card_id TEXT NOT NULL DEFAULT 'cat_default'
  `);
}

async function ensureReady() {
  if (!pool) return false;
  if (!schemaReadyPromise) {
    schemaReadyPromise = Promise.all([ensureWalletSchema(), ensureVipLoaded()]).catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  await schemaReadyPromise;
  await ensureVipLoaded().catch(() => {});
  return true;
}

export async function getOrCreateWallet(userId) {
  const uid = String(userId);
  if (!(await ensureReady())) {
    return formatWalletRow(uid, null);
  }
  await pool.query(
    `INSERT INTO miniapp_wallets (user_id)
     VALUES ($1)
     ON CONFLICT (user_id) DO NOTHING`,
    [uid]
  );
  const res = await pool.query(
    `SELECT * FROM miniapp_wallets WHERE user_id = $1 LIMIT 1`,
    [uid]
  );
  return formatWalletRow(uid, res.rows[0] || null);
}

export async function creditWalletCoins(userId, amount, client = null) {
  const uid = String(userId);
  const coins = Math.max(0, Math.round(Number(amount || 0)));
  if (!coins) return getOrCreateWallet(uid);
  const q = client || pool;
  if (!q) return formatWalletRow(uid, { coins });
  if (!client) {
    await ensureReady();
  }

  if (await isVipUser(uid)) {
    return getOrCreateWallet(uid);
  }

  const res = await q.query(
    `INSERT INTO miniapp_wallets (user_id, coins, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (user_id) DO UPDATE
     SET coins = miniapp_wallets.coins + EXCLUDED.coins,
         updated_at = NOW()
     RETURNING *`,
    [uid, coins]
  );
  return formatWalletRow(uid, res.rows[0]);
}

export async function awardMatchCoins(userId, outcome, surrenderStage = "none") {
  const uid = String(userId);
  if (outcome !== "win") {
    return { earned: 0, wallet: await getOrCreateWallet(uid) };
  }
  if (surrenderStage === "early" || surrenderStage === "mid") {
    return { earned: 0, wallet: await getOrCreateWallet(uid) };
  }
  const wallet = await creditWalletCoins(uid, MATCH_WIN_COINS);
  return { earned: MATCH_WIN_COINS, wallet };
}

export async function purchaseWalletItem(userId, kind, itemId) {
  const uid = String(userId);
  const price = getItemPrice(kind, itemId);
  if (price === null) {
    return { ok: false, error: "العنصر غير موجود في المتجر.", status: 400 };
  }
  if (!(await ensureReady())) {
    return { ok: false, error: "قاعدة البيانات غير متصلة حالياً.", status: 503 };
  }

  const vip = await isVipUser(uid);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO miniapp_wallets (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
      [uid]
    );
    const res = await client.query(
      `SELECT * FROM miniapp_wallets WHERE user_id = $1 FOR UPDATE`,
      [uid]
    );
    const row = res.rows[0];
    const wallet = formatWalletRow(uid, row);

    if (kind === "frame") {
      if (wallet.ownedFrames.includes(itemId)) {
        const updated = await client.query(
          `UPDATE miniapp_wallets SET equipped_frame_id = $2, updated_at = NOW() WHERE user_id = $1 RETURNING *`,
          [uid, itemId]
        );
        await client.query("COMMIT");
        return { ok: true, alreadyOwned: true, wallet: formatWalletRow(uid, updated.rows[0]) };
      }
      if (!vip && wallet.coins < price) {
        await client.query("ROLLBACK");
        return { ok: false, error: "رصيدك غير كافٍ لشراء هذا الإطار.", status: 400, wallet };
      }
      const nextFrames = [...wallet.ownedFrames, itemId];
      const updated = await client.query(
        `UPDATE miniapp_wallets
         SET coins = CASE WHEN $4 THEN coins ELSE coins - $2 END,
             owned_frames = $3::jsonb,
             equipped_frame_id = $5,
             updated_at = NOW()
         WHERE user_id = $1
         RETURNING *`,
        [uid, price, JSON.stringify(nextFrames), vip, itemId]
      );
      await client.query("COMMIT");
      return { ok: true, wallet: formatWalletRow(uid, updated.rows[0]) };
    }

    if (kind === "disc") {
      if (wallet.ownedDiscs.includes(itemId)) {
        const updated = await client.query(
          `UPDATE miniapp_wallets SET equipped_disc_id = $2, updated_at = NOW() WHERE user_id = $1 RETURNING *`,
          [uid, itemId]
        );
        await client.query("COMMIT");
        return { ok: true, alreadyOwned: true, wallet: formatWalletRow(uid, updated.rows[0]) };
      }
      if (!vip && wallet.coins < price) {
        await client.query("ROLLBACK");
        return { ok: false, error: "رصيدك غير كافٍ لشراء هذا القرص.", status: 400, wallet };
      }
      const nextDiscs = [...wallet.ownedDiscs, itemId];
      const updated = await client.query(
        `UPDATE miniapp_wallets
         SET coins = CASE WHEN $4 THEN coins ELSE coins - $2 END,
             owned_discs = $3::jsonb,
             equipped_disc_id = $5,
             updated_at = NOW()
         WHERE user_id = $1
         RETURNING *`,
        [uid, price, JSON.stringify(nextDiscs), vip, itemId]
      );
      await client.query("COMMIT");
      return { ok: true, wallet: formatWalletRow(uid, updated.rows[0]) };
    }

    if (kind === "card") {
      if (wallet.ownedCards.includes(itemId)) {
        const updated = await client.query(
          `UPDATE miniapp_wallets SET equipped_card_id = $2, updated_at = NOW() WHERE user_id = $1 RETURNING *`,
          [uid, itemId]
        );
        await client.query("COMMIT");
        return { ok: true, alreadyOwned: true, wallet: formatWalletRow(uid, updated.rows[0]) };
      }
      if (!vip && wallet.coins < price) {
        await client.query("ROLLBACK");
        return { ok: false, error: "رصيدك غير كافٍ لشراء هذه البطاقة.", status: 400, wallet };
      }
      const nextCards = [...wallet.ownedCards, itemId];
      const updated = await client.query(
        `UPDATE miniapp_wallets
         SET coins = CASE WHEN $4 THEN coins ELSE coins - $2 END,
             owned_cards = $3::jsonb,
             equipped_card_id = $5,
             updated_at = NOW()
         WHERE user_id = $1
         RETURNING *`,
        [uid, price, JSON.stringify(nextCards), vip, itemId]
      );
      await client.query("COMMIT");
      return { ok: true, wallet: formatWalletRow(uid, updated.rows[0]) };
    }

    if (kind === "cue") {
      if (wallet.ownedCues.includes(itemId)) {
        const updated = await client.query(
          `UPDATE miniapp_wallets SET equipped_cue_id = $2, updated_at = NOW() WHERE user_id = $1 RETURNING *`,
          [uid, itemId]
        );
        await client.query("COMMIT");
        return { ok: true, alreadyOwned: true, wallet: formatWalletRow(uid, updated.rows[0]) };
      }
      if (!vip && wallet.coins < price) {
        await client.query("ROLLBACK");
        return { ok: false, error: "رصيدك غير كافٍ لشراء هذه العصا.", status: 400, wallet };
      }
      const nextCues = [...wallet.ownedCues, itemId];
      const updated = await client.query(
        `UPDATE miniapp_wallets
         SET coins = CASE WHEN $4 THEN coins ELSE coins - $2 END,
             owned_cues = $3::jsonb,
             equipped_cue_id = $5,
             updated_at = NOW()
         WHERE user_id = $1
         RETURNING *`,
        [uid, price, JSON.stringify(nextCues), vip, itemId]
      );
      await client.query("COMMIT");
      return { ok: true, wallet: formatWalletRow(uid, updated.rows[0]) };
    }

    await client.query("ROLLBACK");
    return { ok: false, error: "نوع العنصر غير مدعوم.", status: 400 };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("[WALLET] purchase failed:", err?.message || err);
    return { ok: false, error: "حدث خطأ أثناء إتمام الشراء.", status: 500 };
  } finally {
    client.release();
  }
}

export async function equipWalletItem(userId, kind, itemId) {
  const uid = String(userId);
  if (!pool) {
    return { ok: false, error: "قاعدة البيانات غير متصلة حالياً.", status: 503 };
  }
  const wallet = await getOrCreateWallet(uid);
  const value = itemId === null || itemId === undefined || itemId === "" ? null : String(itemId);

  if (kind === "frame") {
    if (value !== null && !wallet.ownedFrames.includes(value)) {
      return { ok: false, error: "لا تملك هذا الإطار.", status: 403 };
    }
    const res = await pool.query(
      `UPDATE miniapp_wallets SET equipped_frame_id = $2, updated_at = NOW() WHERE user_id = $1 RETURNING *`,
      [uid, value]
    );
    return { ok: true, wallet: formatWalletRow(uid, res.rows[0]) };
  }

  if (kind === "disc") {
    if (value !== null && !wallet.ownedDiscs.includes(value)) {
      return { ok: false, error: "لا تملك هذا القرص.", status: 403 };
    }
    const res = await pool.query(
      `UPDATE miniapp_wallets SET equipped_disc_id = $2, updated_at = NOW() WHERE user_id = $1 RETURNING *`,
      [uid, value]
    );
    return { ok: true, wallet: formatWalletRow(uid, res.rows[0]) };
  }

  if (kind === "card") {
    const nextCard = value || "cat_default";
    if (nextCard !== "cat_default" && !wallet.ownedCards.includes(nextCard)) {
      return { ok: false, error: "لا تملك هذه البطاقة.", status: 403 };
    }
    const res = await pool.query(
      `UPDATE miniapp_wallets SET equipped_card_id = $2, updated_at = NOW() WHERE user_id = $1 RETURNING *`,
      [uid, nextCard]
    );
    return { ok: true, wallet: formatWalletRow(uid, res.rows[0]) };
  }

  if (kind === "cue") {
    const nextCue = value || "basic";
    if (nextCue !== "basic" && !wallet.ownedCues.includes(nextCue)) {
      return { ok: false, error: "لا تملك هذه العصا.", status: 403 };
    }
    const res = await pool.query(
      `UPDATE miniapp_wallets SET equipped_cue_id = $2, updated_at = NOW() WHERE user_id = $1 RETURNING *`,
      [uid, nextCue]
    );
    return { ok: true, wallet: formatWalletRow(uid, res.rows[0]) };
  }

  if (kind === "theme") {
    const nextTheme = value && VALID_THEME_IDS.has(value) ? value : "classic_blue";
    const res = await pool.query(
      `UPDATE miniapp_wallets SET equipped_theme_id = $2, updated_at = NOW() WHERE user_id = $1 RETURNING *`,
      [uid, nextTheme]
    );
    return { ok: true, wallet: formatWalletRow(uid, res.rows[0]) };
  }

  return { ok: false, error: "نوع العنصر غير صالح.", status: 400 };
}

export async function unlockMedia(userId) {
  const uid = String(userId);
  if (!(await ensureReady())) {
    return { ok: false, error: "قاعدة البيانات غير متصلة حالياً.", status: 503 };
  }
  const vip = await isVipUser(uid);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO miniapp_wallets (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
      [uid]
    );
    const res = await client.query(
      `SELECT * FROM miniapp_wallets WHERE user_id = $1 FOR UPDATE`,
      [uid]
    );
    const wallet = formatWalletRow(uid, res.rows[0]);
    if (wallet.mediaUnlocked) {
      await client.query("COMMIT");
      return { ok: true, alreadyUnlocked: true, wallet };
    }
    if (!vip && wallet.coins < MEDIA_UNLOCK_PRICE) {
      await client.query("ROLLBACK");
      return {
        ok: false,
        error: `رصيدك غير كافٍ، يلزم ${MEDIA_UNLOCK_PRICE} عملة لتفعيل الفيديو والصور المتحركة.`,
        status: 400,
        wallet,
      };
    }
    const updated = await client.query(
      `UPDATE miniapp_wallets
       SET coins = CASE WHEN $3 THEN coins ELSE coins - $2 END,
           media_unlocked = TRUE,
           updated_at = NOW()
       WHERE user_id = $1
       RETURNING *`,
      [uid, MEDIA_UNLOCK_PRICE, vip]
    );
    await client.query("COMMIT");
    return { ok: true, wallet: formatWalletRow(uid, updated.rows[0]) };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("[WALLET] unlockMedia failed:", err?.message || err);
    return { ok: false, error: "تعذّر تفعيل ميزة الفيديو والصور المتحركة.", status: 500 };
  } finally {
    client.release();
  }
}

export async function formatWalletForClient(userId, row) {
  await ensureVipLoaded().catch(() => {});
  return formatWalletRow(userId, row);
}


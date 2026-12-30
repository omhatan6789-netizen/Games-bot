import { pool } from "./db.js";

const VALID_LANGS = new Set(["ar", "en", "ru", "zh-hans", "zh-hant", "fa"]);
const VALID_THEMES = new Set(["dark", "light"]);
const VALID_PRIVACY = new Set(["everyone", "none"]);

const MAX_AVATAR_LEN = 2_400_000;
const MAX_BANNER_LEN = 3_400_000;

let schemaReadyPromise = null;

function cleanText(val, maxLen = 128) {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

function cleanMediaDataUrl(val, maxLen) {
  if (val === null) return null;
  if (typeof val !== "string") return undefined;
  const trimmed = val.trim();
  if (!trimmed) return null;
  if (trimmed.length > maxLen) return undefined;
  if (
    !/^data:(image\/(png|jpeg|jpg|webp|gif)|video\/(mp4|webm));base64,[A-Za-z0-9+/=]+$/.test(trimmed)
  ) {
    return undefined;
  }
  return trimmed;
}

function formatProfileRow(row) {
  const matches = Math.max(0, Number(row?.matches ?? 0));
  const wins = Math.max(0, Number(row?.wins ?? 0));
  const losses = Math.max(0, Number(row?.losses ?? 0));
  const draws = Math.max(0, Number(row?.draws ?? 0));
  const winRate = matches > 0 ? Math.round((wins / matches) * 100) : 0;
  return {
    userId: String(row?.user_id ?? ""),
    matches,
    wins,
    losses,
    draws,
    winRate,
    lang: VALID_LANGS.has(row?.lang) ? row.lang : "ar",
    theme: VALID_THEMES.has(row?.theme) ? row.theme : "dark",
    chatPrivacy: row?.chat_privacy === "none" ? "none" : "everyone",
    customAvatar: typeof row?.custom_avatar === "string" ? row.custom_avatar : null,
    customBanner: typeof row?.custom_banner === "string" ? row.custom_banner : null,
  };
}

export async function ensureProfilesSchema() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS miniapp_profiles (
      user_id BIGINT PRIMARY KEY,
      first_name TEXT,
      last_name TEXT,
      username TEXT,
      photo_url TEXT,
      matches INTEGER NOT NULL DEFAULT 0,
      wins INTEGER NOT NULL DEFAULT 0,
      losses INTEGER NOT NULL DEFAULT 0,
      draws INTEGER NOT NULL DEFAULT 0,
      lang TEXT NOT NULL DEFAULT 'ar',
      theme TEXT NOT NULL DEFAULT 'dark',
      chat_privacy TEXT NOT NULL DEFAULT 'everyone',
      custom_avatar TEXT,
      custom_banner TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

async function ensureReady() {
  if (!pool) return false;
  if (!schemaReadyPromise) {
    schemaReadyPromise = ensureProfilesSchema().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  await schemaReadyPromise;
  return true;
}

export async function upsertMiniAppProfile(user) {
  if (!user?.id || !(await ensureReady())) return null;
  const uid = String(user.id);
  const firstName = cleanText(user.first_name, 120);
  const lastName = cleanText(user.last_name, 120);
  const username = cleanText(user.username, 64);
  const photoUrl =
    typeof user.photo_url === "string" && /^https?:\/\//i.test(user.photo_url)
      ? user.photo_url.slice(0, 512)
      : null;

  const res = await pool.query(
    `INSERT INTO miniapp_profiles (user_id, first_name, last_name, username, photo_url, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW())
     ON CONFLICT (user_id) DO UPDATE
     SET first_name = COALESCE(EXCLUDED.first_name, miniapp_profiles.first_name),
         last_name = COALESCE(EXCLUDED.last_name, miniapp_profiles.last_name),
         username = COALESCE(EXCLUDED.username, miniapp_profiles.username),
         photo_url = COALESCE(EXCLUDED.photo_url, miniapp_profiles.photo_url),
         updated_at = NOW()
     RETURNING *`,
    [uid, firstName, lastName, username, photoUrl]
  );
  return formatProfileRow(res.rows[0]);
}

export async function recordMatchStats(user, outcome, surrenderStage = "none") {
  if (!user?.id || !["win", "loss", "draw"].includes(outcome)) return null;
  if (!(await ensureReady())) return null;

  const uid = String(user.id);
  const firstName = cleanText(user.first_name, 120);
  const lastName = cleanText(user.last_name, 120);
  const username = cleanText(user.username, 64);

  const countWin =
    outcome === "win" && surrenderStage !== "early" && surrenderStage !== "mid" ? 1 : 0;
  const countLoss = outcome === "loss" ? 1 : 0;
  const countDraw = outcome === "draw" ? 1 : 0;

  const res = await pool.query(
    `INSERT INTO miniapp_profiles (
       user_id, first_name, last_name, username, matches, wins, losses, draws, updated_at
     )
     VALUES ($1, $2, $3, $4, 1, $5, $6, $7, NOW())
     ON CONFLICT (user_id) DO UPDATE
     SET first_name = COALESCE(EXCLUDED.first_name, miniapp_profiles.first_name),
         last_name = COALESCE(EXCLUDED.last_name, miniapp_profiles.last_name),
         username = COALESCE(EXCLUDED.username, miniapp_profiles.username),
         matches = miniapp_profiles.matches + 1,
         wins = miniapp_profiles.wins + EXCLUDED.wins,
         losses = miniapp_profiles.losses + EXCLUDED.losses,
         draws = miniapp_profiles.draws + EXCLUDED.draws,
         updated_at = NOW()
     RETURNING *`,
    [uid, firstName, lastName, username, countWin, countLoss, countDraw]
  );
  return formatProfileRow(res.rows[0]);
}

export async function updateProfilePreferences(userId, patch = {}) {
  if (!userId || !(await ensureReady())) return null;
  const uid = String(userId);

  const updates = [];
  const params = [uid];
  let idx = 2;

  if (typeof patch.lang === "string" && VALID_LANGS.has(patch.lang)) {
    updates.push(`lang = $${idx++}`);
    params.push(patch.lang);
  }
  if (typeof patch.theme === "string" && VALID_THEMES.has(patch.theme)) {
    updates.push(`theme = $${idx++}`);
    params.push(patch.theme);
  }
  if (typeof patch.chatPrivacy === "string" && VALID_PRIVACY.has(patch.chatPrivacy)) {
    updates.push(`chat_privacy = $${idx++}`);
    params.push(patch.chatPrivacy);
  }
  if (Object.hasOwn(patch, "customAvatar")) {
    const cleaned = cleanMediaDataUrl(patch.customAvatar, MAX_AVATAR_LEN);
    if (cleaned !== undefined) {
      updates.push(`custom_avatar = $${idx++}`);
      params.push(cleaned);
    }
  }
  if (Object.hasOwn(patch, "customBanner")) {
    const cleaned = cleanMediaDataUrl(patch.customBanner, MAX_BANNER_LEN);
    if (cleaned !== undefined) {
      updates.push(`custom_banner = $${idx++}`);
      params.push(cleaned);
    }
  }

  await pool.query(
    `INSERT INTO miniapp_profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
    [uid]
  );

  if (updates.length === 0) {
    const res = await pool.query(`SELECT * FROM miniapp_profiles WHERE user_id = $1 LIMIT 1`, [uid]);
    return res.rows[0] ? formatProfileRow(res.rows[0]) : null;
  }

  updates.push("updated_at = NOW()");
  const res = await pool.query(
    `UPDATE miniapp_profiles SET ${updates.join(", ")} WHERE user_id = $1 RETURNING *`,
    params
  );
  return formatProfileRow(res.rows[0]);
}

export async function getMiniAppProfile(userId) {
  if (!userId || !(await ensureReady())) return null;
  const res = await pool.query(`SELECT * FROM miniapp_profiles WHERE user_id = $1 LIMIT 1`, [
    String(userId),
  ]);
  return res.rows[0] ? formatProfileRow(res.rows[0]) : null;
}

import { pool } from "./db.js";
import {
  PERMANENT_VIP_ID,
  isVipInfiniteUser,
  setDynamicVipIds,
} from "./miniapp-catalog.js";

export { PERMANENT_VIP_ID };

const INITIAL_SEEDED_VIPS = ["5435187515"];
const VIP_SEED_META_KEY = "vip_seeded_v1";

let vipReadyPromise = null;
let vipCacheLoaded = false;

function cleanDisplayName(firstName, lastName, username, fallbackId) {
  const full = [firstName, lastName].filter(Boolean).join(" ").trim();
  if (full) return full.slice(0, 80);
  if (username) return `@${String(username).replace(/^@+/, "")}`;
  return `حساب #${fallbackId}`;
}

export async function refreshVipCache() {
  if (!pool) return;
  const res = await pool.query(
    `SELECT user_id FROM miniapp_vip_users ORDER BY added_at ASC`
  );
  const ids = res.rows.map((r) => String(r.user_id));
  setDynamicVipIds(ids);
  vipCacheLoaded = true;
}

export async function ensureVipSchema() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS miniapp_vip_users (
      user_id BIGINT PRIMARY KEY,
      added_by BIGINT NOT NULL,
      note TEXT,
      added_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS miniapp_meta (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  // Seed initial VIPs only once so removing them later via the bot persists across restarts.
  const seedCheck = await pool.query(
    `SELECT value FROM miniapp_meta WHERE key = $1 LIMIT 1`,
    [VIP_SEED_META_KEY]
  );
  if (seedCheck.rowCount === 0) {
    for (const seedId of INITIAL_SEEDED_VIPS) {
      await pool.query(
        `INSERT INTO miniapp_vip_users (user_id, added_by, note)
         VALUES ($1, $2, 'initial_seed')
         ON CONFLICT (user_id) DO NOTHING`,
        [seedId, PERMANENT_VIP_ID]
      );
    }
    await pool.query(
      `INSERT INTO miniapp_meta (key, value, updated_at)
       VALUES ($1, 'true', NOW())
       ON CONFLICT (key) DO NOTHING`,
      [VIP_SEED_META_KEY]
    );
  }

  await refreshVipCache();
}

export async function ensureVipLoaded() {
  if (!pool) return false;
  if (vipCacheLoaded) return true;
  if (!vipReadyPromise) {
    vipReadyPromise = ensureVipSchema().catch((err) => {
      vipReadyPromise = null;
      throw err;
    });
  }
  await vipReadyPromise;
  return true;
}

export async function isVipUser(userId) {
  if (userId === null || userId === undefined) return false;
  const uid = String(userId).trim();
  if (!uid) return false;
  if (uid === PERMANENT_VIP_ID) return true;
  try {
    await ensureVipLoaded();
  } catch {}
  return isVipInfiniteUser(uid);
}

async function resolveTelegramTarget(query, botToken = process.env.BOT_TOKEN) {
  const raw = String(query || "").trim();
  if (!raw) return null;

  const isNumeric = /^\d{5,15}$/.test(raw);
  const cleanUsername = raw.replace(/^@+/, "").trim();
  const isUsername = !isNumeric && /^[A-Za-z0-9_]{3,32}$/.test(cleanUsername);
  if (!isNumeric && !isUsername) return null;

  if (pool) {
    try {
      const res = isNumeric
        ? await pool.query(
            `SELECT user_id, first_name, last_name, username
             FROM miniapp_profiles WHERE user_id = $1 LIMIT 1`,
            [raw]
          )
        : await pool.query(
            `SELECT user_id, first_name, last_name, username
             FROM miniapp_profiles WHERE LOWER(username) = LOWER($1) LIMIT 1`,
            [cleanUsername]
          );
      if (res.rows[0]) {
        const r = res.rows[0];
        return {
          userId: String(r.user_id),
          name: cleanDisplayName(r.first_name, r.last_name, r.username, r.user_id),
          username: r.username || null,
        };
      }
    } catch {}

    try {
      const res = isNumeric
        ? await pool.query(
            `SELECT user_id, first_name, username FROM users WHERE user_id = $1 LIMIT 1`,
            [raw]
          )
        : await pool.query(
            `SELECT user_id, first_name, username FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1`,
            [cleanUsername]
          );
      if (res.rows[0]) {
        const r = res.rows[0];
        return {
          userId: String(r.user_id),
          name: cleanDisplayName(r.first_name, "", r.username, r.user_id),
          username: r.username || null,
        };
      }
    } catch {}
  }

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
        };
      }
    } catch {}
  }

  if (isNumeric) {
    return {
      userId: raw,
      name: `حساب #${raw}`,
      username: null,
    };
  }
  return null;
}

async function lookupProfilesMap(userIds) {
  const map = new Map();
  if (!pool || !userIds.length) return map;
  const unique = [...new Set(userIds.map((id) => String(id)))];

  try {
    const res = await pool.query(
      `SELECT user_id, first_name, last_name, username
       FROM miniapp_profiles
       WHERE user_id = ANY($1::bigint[])`,
      [unique]
    );
    for (const r of res.rows) {
      map.set(String(r.user_id), {
        name: cleanDisplayName(r.first_name, r.last_name, r.username, r.user_id),
        username: r.username || null,
      });
    }
  } catch {}

  const missing = unique.filter((id) => !map.has(id));
  if (missing.length) {
    try {
      const res = await pool.query(
        `SELECT user_id, first_name, username
         FROM users
         WHERE user_id = ANY($1::bigint[])`,
        [missing]
      );
      for (const r of res.rows) {
        map.set(String(r.user_id), {
          name: cleanDisplayName(r.first_name, "", r.username, r.user_id),
          username: r.username || null,
        });
      }
    } catch {}
  }

  return map;
}

export async function listVipUsers() {
  if (!(await ensureVipLoaded())) {
    return [
      {
        userId: PERMANENT_VIP_ID,
        name: "المالك",
        username: null,
        permanent: true,
        addedAt: null,
      },
    ];
  }

  const res = await pool.query(
    `SELECT user_id, added_by, added_at
     FROM miniapp_vip_users
     ORDER BY added_at ASC`
  );
  const dynamicRows = res.rows.filter((r) => String(r.user_id) !== PERMANENT_VIP_ID);
  const allIds = [PERMANENT_VIP_ID, ...dynamicRows.map((r) => String(r.user_id))];
  const profiles = await lookupProfilesMap(allIds);

  const ownerInfo = profiles.get(PERMANENT_VIP_ID);
  const list = [
    {
      userId: PERMANENT_VIP_ID,
      name: ownerInfo?.name || "المالك",
      username: ownerInfo?.username || null,
      permanent: true,
      addedAt: null,
    },
  ];

  for (const r of dynamicRows) {
    const id = String(r.user_id);
    const info = profiles.get(id);
    list.push({
      userId: id,
      name: info?.name || `حساب #${id}`,
      username: info?.username || null,
      permanent: false,
      addedAt: r.added_at instanceof Date ? r.added_at.toISOString() : String(r.added_at || ""),
    });
  }

  return list;
}

export async function addVipUser(targetQuery, addedBy = PERMANENT_VIP_ID, botToken = process.env.BOT_TOKEN) {
  if (!(await ensureVipLoaded())) {
    return { ok: false, error: "قاعدة البيانات غير متصلة حالياً." };
  }
  const target = await resolveTelegramTarget(targetQuery, botToken);
  if (!target) {
    return {
      ok: false,
      error: "لم نتمكن من العثور على الحساب. أرسل آيدي رقمي صحيح أو @username.",
    };
  }
  if (target.userId === PERMANENT_VIP_ID) {
    return {
      ok: true,
      alreadyVip: true,
      permanent: true,
      user: target,
    };
  }

  const ins = await pool.query(
    `INSERT INTO miniapp_vip_users (user_id, added_by)
     VALUES ($1, $2)
     ON CONFLICT (user_id) DO NOTHING
     RETURNING user_id`,
    [target.userId, String(addedBy)]
  );
  await refreshVipCache();

  return {
    ok: true,
    alreadyVip: ins.rowCount === 0,
    permanent: false,
    user: target,
  };
}

export async function removeVipUser(targetQuery, botToken = process.env.BOT_TOKEN) {
  if (!(await ensureVipLoaded())) {
    return { ok: false, error: "قاعدة البيانات غير متصلة حالياً." };
  }
  const raw = String(targetQuery || "").trim();
  const isNumeric = /^\d{5,15}$/.test(raw);
  let targetId = isNumeric ? raw : "";

  if (!targetId) {
    const resolved = await resolveTelegramTarget(raw, botToken);
    if (resolved) targetId = resolved.userId;
  }
  if (!targetId) {
    return { ok: false, error: "أرسل آيدي رقمي صحيح أو @username للحساب." };
  }
  if (targetId === PERMANENT_VIP_ID) {
    return { ok: false, error: "لا يمكن إزالة حساب المالك الأساسي من الـ VIP." };
  }

  const del = await pool.query(
    `DELETE FROM miniapp_vip_users WHERE user_id = $1::bigint RETURNING user_id`,
    [targetId]
  );
  await refreshVipCache();

  if (del.rowCount === 0) {
    return { ok: false, error: `الحساب ${targetId} ليس ضمن قائمة الـ VIP حالياً.` };
  }
  return { ok: true, userId: targetId };
}

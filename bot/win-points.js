import { pool } from "./db.js";
import { isValidMiniGameId } from "./miniapp-catalog.js";

let schemaReadyPromise = null;

function cleanText(val, maxLen = 128) {
  if (typeof val !== "string") return null;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

function formatEntryName(row) {
  const fullName = [row?.first_name, row?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();
  if (fullName) return fullName;
  if (row?.username) return `@${row.username}`;
  return `User ${row?.user_id ?? ""}`.trim();
}

export function normalizeLeaderboardGameId(gameId) {
  if (typeof gameId !== "string") return "all";
  const normalized = gameId.trim().toLowerCase();
  if (!normalized || normalized === "all") return "all";
  return isValidMiniGameId(normalized) ? normalized : "all";
}

export async function ensureWinPointsSchema() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS miniapp_game_wins (
      user_id BIGINT NOT NULL,
      game_id TEXT NOT NULL,
      wins INTEGER NOT NULL DEFAULT 0,
      first_name TEXT,
      last_name TEXT,
      username TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, game_id)
    )
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_miniapp_game_wins_game_wins
    ON miniapp_game_wins (game_id, wins DESC, user_id ASC)
  `);
}

async function ensureReady() {
  if (!pool) return false;
  if (!schemaReadyPromise) {
    schemaReadyPromise = ensureWinPointsSchema().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  await schemaReadyPromise;
  return true;
}

export async function recordGameWin(user, gameId) {
  const normalizedGameId = typeof gameId === "string" ? gameId.trim().toLowerCase() : "";
  if (!user?.id || !isValidMiniGameId(normalizedGameId)) {
    return { recorded: false, wins: 0 };
  }
  if (!(await ensureReady())) {
    return { recorded: false, wins: 0 };
  }

  const uid = String(user.id);
  const firstName = cleanText(user.first_name, 120);
  const lastName = cleanText(user.last_name, 120);
  const username = cleanText(user.username, 64);

  const res = await pool.query(
    `INSERT INTO miniapp_game_wins (user_id, game_id, wins, first_name, last_name, username, updated_at)
     VALUES ($1, $2, 1, $3, $4, $5, NOW())
     ON CONFLICT (user_id, game_id) DO UPDATE
     SET wins = miniapp_game_wins.wins + 1,
         first_name = COALESCE(EXCLUDED.first_name, miniapp_game_wins.first_name),
         last_name = COALESCE(EXCLUDED.last_name, miniapp_game_wins.last_name),
         username = COALESCE(EXCLUDED.username, miniapp_game_wins.username),
         updated_at = NOW()
     RETURNING wins`,
    [uid, normalizedGameId, firstName, lastName, username]
  );

  return {
    recorded: true,
    wins: Number(res.rows[0]?.wins ?? 1),
    gameId: normalizedGameId,
  };
}

/**
 * @param {{ gameId?: string, viewerUserId?: number | string | null, limit?: number }} [options]
 */
export async function getWinLeaderboard({
  gameId = "all",
  viewerUserId = null,
  limit = 15,
} = {}) {
  const normalizedGameId = normalizeLeaderboardGameId(gameId);
  const safeLimit = Math.max(1, Math.min(50, Math.floor(Number(limit) || 15)));

  if (!(await ensureReady())) {
    return {
      gameId: normalizedGameId,
      leaderboard: [],
      me: viewerUserId ? { points: 0, rank: null } : null,
    };
  }

  let topRows = [];
  if (normalizedGameId === "all") {
    try {
      const topResult = await pool.query(
        `SELECT
           w.user_id,
           SUM(w.wins)::int AS points,
           COALESCE(MAX(u.first_name), MAX(w.first_name)) AS first_name,
           COALESCE(MAX(u.last_name), MAX(w.last_name)) AS last_name,
           COALESCE(MAX(u.username), MAX(w.username)) AS username
         FROM miniapp_game_wins w
         LEFT JOIN users u ON u.user_id = w.user_id
         WHERE w.wins > 0
         GROUP BY w.user_id
         HAVING SUM(w.wins) > 0
         ORDER BY points DESC, w.user_id ASC
         LIMIT $1`,
        [safeLimit]
      );
      topRows = topResult.rows;
    } catch {
      // Fallback if bot's `users` table does not exist yet on a fresh DATABASE_URL
      const topResult = await pool.query(
        `SELECT
           w.user_id,
           SUM(w.wins)::int AS points,
           MAX(w.first_name) AS first_name,
           MAX(w.last_name) AS last_name,
           MAX(w.username) AS username
         FROM miniapp_game_wins w
         WHERE w.wins > 0
         GROUP BY w.user_id
         HAVING SUM(w.wins) > 0
         ORDER BY points DESC, w.user_id ASC
         LIMIT $1`,
        [safeLimit]
      );
      topRows = topResult.rows;
    }
  } else {
    try {
      const topResult = await pool.query(
        `SELECT
           w.user_id,
           w.wins::int AS points,
           COALESCE(u.first_name, w.first_name) AS first_name,
           COALESCE(u.last_name, w.last_name) AS last_name,
           COALESCE(u.username, w.username) AS username
         FROM miniapp_game_wins w
         LEFT JOIN users u ON u.user_id = w.user_id
         WHERE w.game_id = $1 AND w.wins > 0
         ORDER BY w.wins DESC, w.user_id ASC
         LIMIT $2`,
        [normalizedGameId, safeLimit]
      );
      topRows = topResult.rows;
    } catch {
      // Fallback if bot's `users` table does not exist yet on a fresh DATABASE_URL
      const topResult = await pool.query(
        `SELECT
           w.user_id,
           w.wins::int AS points,
           w.first_name,
           w.last_name,
           w.username
         FROM miniapp_game_wins w
         WHERE w.game_id = $1 AND w.wins > 0
         ORDER BY w.wins DESC, w.user_id ASC
         LIMIT $2`,
        [normalizedGameId, safeLimit]
      );
      topRows = topResult.rows;
    }
  }

  // Load profile photos only for the podium (top three).
  const avatarByUserId = new Map();
  if (topRows.length > 0) {
    try {
      const avatarResult = await pool.query(
        `SELECT user_id,
                COALESCE(NULLIF(custom_avatar, ''), NULLIF(photo_url, '')) AS avatar_url
         FROM miniapp_profiles
         WHERE user_id = ANY($1::bigint[])`,
        [topRows.slice(0, 3).map((row) => String(row.user_id))]
      );
      for (const row of avatarResult.rows) {
        if (row.avatar_url) avatarByUserId.set(String(row.user_id), row.avatar_url);
      }
    } catch {
      // Keep the leaderboard available even if profile photos are unavailable.
    }
  }

  const leaderboard = topRows.map((row, idx) => ({
    userId: String(row.user_id),
    name: formatEntryName(row),
    username: row.username || null,
    points: Number(row.points || 0),
    rank: idx + 1,
    avatarUrl: idx < 3 ? avatarByUserId.get(String(row.user_id)) || null : null,
  }));

  let me = null;
  if (viewerUserId) {
    const uid = String(viewerUserId);
    if (normalizedGameId === "all") {
      const mePtsRes = await pool.query(
        `SELECT COALESCE(SUM(wins), 0)::int AS points
         FROM miniapp_game_wins
         WHERE user_id = $1`,
        [uid]
      );
      const myPoints = Number(mePtsRes.rows[0]?.points ?? 0);
      let myRank = null;
      if (myPoints > 0) {
        const rankRes = await pool.query(
          `SELECT COUNT(*)::int + 1 AS rank
           FROM (
             SELECT user_id, SUM(wins)::int AS total_wins
             FROM miniapp_game_wins
             GROUP BY user_id
             HAVING SUM(wins) > $1 OR (SUM(wins) = $1 AND user_id < $2)
           ) ranked`,
          [myPoints, uid]
        );
        myRank = Number(rankRes.rows[0]?.rank ?? 1);
      }
      me = { points: myPoints, rank: myRank };
    } else {
      const mePtsRes = await pool.query(
        `SELECT COALESCE(wins, 0)::int AS points
         FROM miniapp_game_wins
         WHERE user_id = $1 AND game_id = $2`,
        [uid, normalizedGameId]
      );
      const myPoints = Number(mePtsRes.rows[0]?.points ?? 0);
      let myRank = null;
      if (myPoints > 0) {
        const rankRes = await pool.query(
          `SELECT COUNT(*)::int + 1 AS rank
           FROM miniapp_game_wins
           WHERE game_id = $1 AND (wins > $2 OR (wins = $2 AND user_id < $3))`,
          [normalizedGameId, myPoints, uid]
        );
        myRank = Number(rankRes.rows[0]?.rank ?? 1);
      }
      me = { points: myPoints, rank: myRank };
    }
  }

  return { gameId: normalizedGameId, leaderboard, me };
}

const RESET_META_KEY = "leaderboard_reset_at";

export async function getLeaderboardResetAt() {
  if (!pool) return null;
  try {
    const res = await pool.query(
      `SELECT value FROM miniapp_meta WHERE key = $1 LIMIT 1`,
      [RESET_META_KEY]
    );
    return res.rows[0]?.value || null;
  } catch {
    return null;
  }
}

export async function resetAllWinPoints() {
  if (!(await ensureReady())) {
    return { ok: false, error: "قاعدة البيانات غير متصلة حالياً." };
  }
  const resetAt = new Date().toISOString();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const del = await client.query(`DELETE FROM miniapp_game_wins`);
    await client.query(`
      CREATE TABLE IF NOT EXISTS miniapp_meta (
        key TEXT PRIMARY KEY,
        value TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await client.query(
      `INSERT INTO miniapp_meta (key, value, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value, updated_at = NOW()`,
      [RESET_META_KEY, resetAt]
    );
    await client.query("COMMIT");
    return { ok: true, deletedRows: del.rowCount || 0, resetAt };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("[WIN-POINTS] resetAllWinPoints failed:", err?.message || err);
    return { ok: false, error: "تعذّر تصفير التوب حالياً." };
  } finally {
    client.release();
  }
}

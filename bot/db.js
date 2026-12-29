import pg from "pg";

const { Pool } = pg;

const rawUrl = (process.env.DATABASE_URL || "").trim();

function shouldUseSsl(connectionString) {
  const mode = (process.env.PGSSLMODE || "").trim().toLowerCase();
  if (mode === "disable") return false;
  if (mode === "require" || mode === "verify-ca" || mode === "verify-full") return true;
  if (/sslmode=(require|verify-ca|verify-full)/i.test(connectionString)) return true;
  // Auto-enable SSL for non-local hosted PostgreSQL (e.g., Render, Neon, Supabase, Railway)
  const isLocal = /@(localhost|127\.0\.0\.1|::1|postgres|db)(:|\/|$)/i.test(connectionString);
  return process.env.NODE_ENV === "production" && !isLocal;
}

export const pool = rawUrl
  ? new Pool({
      connectionString: rawUrl,
      ssl: shouldUseSsl(rawUrl) ? { rejectUnauthorized: false } : undefined,
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    })
  : null;

if (pool) {
  pool.on("error", (err) => {
    console.error("[DB] Idle PostgreSQL client error:", err?.message || err);
  });
}

export async function checkDatabase() {
  if (!pool) return { configured: false };
  await pool.query("select 1");
  return { configured: true };
}

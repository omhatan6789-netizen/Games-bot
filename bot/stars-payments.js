import { pool } from "./db.js";
import { ensureWalletSchema } from "./wallet.js";

const STARS_MIN_COINS = 50;
const STARS_MAX_COINS = 800;
const STARS_STEP_COINS = 25;
const COINS_PER_STAR = 25; // Special offer: 50 coins for 1 Star.

const paidNonces = new Map();
const processedCharges = new Set();

export function calculateStarsForCoins(coins) {
  return coins === 50 ? 1 : Math.round(coins / COINS_PER_STAR);
}

export function isValidCoinPurchase(coins) {
  return Number.isInteger(coins) && (
    coins === 50 ||
    (coins >= 100 && coins <= STARS_MAX_COINS && coins % STARS_STEP_COINS === 0)
  );
}

/**
 * @param {string} nonce
 * @param {number | string | null} [userId]
 */
export function isPaymentConfirmed(nonce, userId = null) {
  if (!nonce || typeof nonce !== "string") return null;
  const entry = paidNonces.get(nonce);
  if (!entry) return null;
  if (userId && entry.userId && String(entry.userId) !== String(userId)) {
    return null;
  }
  return entry;
}

export async function ensureStarPaymentsSchema() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS star_payments (
      charge_id TEXT PRIMARY KEY,
      nonce TEXT,
      user_id BIGINT,
      coins INTEGER NOT NULL,
      stars INTEGER NOT NULL,
      coins_credited BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`ALTER TABLE star_payments ADD COLUMN IF NOT EXISTS coins_credited BOOLEAN NOT NULL DEFAULT FALSE`);;
}

function parseInvoicePayload(rawPayload) {
  if (!rawPayload || typeof rawPayload !== "string") return null;
  try {
    const data = JSON.parse(rawPayload);
    if (data?.k !== "lc") return null;
    const coins = Number(data.c);
    const stars = Number(data.s);
    if (!isValidCoinPurchase(coins) || stars !== calculateStarsForCoins(coins)) {
      return null;
    }
    return {
      coins,
      stars,
      userId: data.u || null,
      nonce: typeof data.n === "string" ? data.n : "",
    };
  } catch {
    return null;
  }
}

export function attachStarsPaymentHandlers(bot) {
  bot.on("pre_checkout_query", async (ctx) => {
    try {
      const q = ctx.preCheckoutQuery;
      const parsed = parseInvoicePayload(q?.invoice_payload);
      if (
        !parsed ||
        (parsed.userId && String(parsed.userId) !== String(q.from?.id || "")) ||
        q.currency !== "XTR" ||
        Number(q.total_amount) !== parsed.stars
      ) {
        await ctx.answerPreCheckoutQuery(false, {
          error_message: "تعذّر التحقق من بيانات الفاتورة، حاول مرة أخرى.",
        });
        return;
      }
      await ctx.answerPreCheckoutQuery(true);
    } catch (err) {
      console.error("[STARS] pre_checkout_query failed:", err?.message || err);
      try {
        await ctx.answerPreCheckoutQuery(false, {
          error_message: "حدث خطأ مؤقت، يرجى المحاولة لاحقاً.",
        });
      } catch {}
    }
  });

  bot.on("message:successful_payment", async (ctx) => {
    const sp = ctx.message?.successful_payment;
    if (!sp || sp.currency !== "XTR") return;
    const chargeId = String(sp.telegram_payment_charge_id || "");
    if (!chargeId || processedCharges.has(chargeId)) return;

    const parsed = parseInvoicePayload(sp.invoice_payload);
    const payerId = ctx.from?.id || null;
    if (!parsed || Number(sp.total_amount) !== parsed.stars ||
        !payerId || (parsed.userId && String(parsed.userId) !== String(payerId))) {
      console.error("[STARS] rejected successful payment: invalid payload, amount, or payer.");
      return;
    }
    if (!pool) {
      console.error("[STARS] payment received but DATABASE_URL is unavailable; wallet was not credited.");
      return;
    }

    const client = await pool.connect();
    let credited = false;
    try {
      await ensureStarPaymentsSchema();
      await ensureWalletSchema();
      await client.query("BEGIN");
      await client.query(
        `INSERT INTO star_payments (charge_id, nonce, user_id, coins, stars, coins_credited)
         VALUES ($1, $2, $3, $4, $5, FALSE)
         ON CONFLICT (charge_id) DO NOTHING`,
        [chargeId, parsed.nonce || null, payerId, parsed.coins, parsed.stars]
      );
      const payment = await client.query(
        `SELECT user_id, coins, stars, coins_credited
         FROM star_payments WHERE charge_id = $1 FOR UPDATE`,
        [chargeId]
      );
      const row = payment.rows[0];
      if (!row || String(row.user_id) !== String(payerId) ||
          Number(row.coins) !== parsed.coins || Number(row.stars) !== parsed.stars) {
        throw new Error("Stored payment does not match payer or invoice.");
      }
      if (!row.coins_credited) {
        await client.query(
          `INSERT INTO miniapp_wallets (user_id, coins, updated_at)
           VALUES ($1, $2, NOW())
           ON CONFLICT (user_id) DO UPDATE
           SET coins = miniapp_wallets.coins + EXCLUDED.coins,
               updated_at = NOW()`,
          [String(payerId), parsed.coins]
        );
        await client.query(
          `UPDATE star_payments SET coins_credited = TRUE WHERE charge_id = $1`,
          [chargeId]
        );
        credited = true;
      }
      await client.query("COMMIT");
      processedCharges.add(chargeId);
      if (parsed.nonce) {
        paidNonces.set(parsed.nonce, {
          chargeId, coins: parsed.coins, stars: parsed.stars,
          userId: payerId, paidAt: Date.now(),
        });
      }
      await ctx.reply(
        `✅ تم استلام ${parsed.stars} نجمة بنجاح و${credited ? `إضافة ${parsed.coins} عملة` : "تم تأكيد رصيد العملات"} إلى رصيدك في 𝒍𝒐𝒌𝒊.`
      );
    } catch (dbErr) {
      await client.query("ROLLBACK").catch(() => {});
      console.error("[STARS] saving payment failed:", dbErr?.message || dbErr);
    } finally {
      client.release();
    }
  });
}

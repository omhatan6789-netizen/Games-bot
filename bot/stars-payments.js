import { pool } from "./db.js";
import { ensureWalletSchema } from "./wallet.js";

const STARS_MIN_COINS = 100;
const STARS_MAX_COINS = 800;
const STARS_STEP_COINS = 25;
const COINS_PER_STAR = 25; // 500 coins = 20 Stars

const paidNonces = new Map();
const processedCharges = new Set();

export function calculateStarsForCoins(coins) {
  return Math.round(coins / COINS_PER_STAR);
}

export function isValidCoinPurchase(coins) {
  return (
    Number.isInteger(coins) &&
    coins >= STARS_MIN_COINS &&
    coins <= STARS_MAX_COINS &&
    coins % STARS_STEP_COINS === 0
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
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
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
    try {
      const sp = ctx.message?.successful_payment;
      if (!sp || sp.currency !== "XTR") return;
      const chargeId = String(sp.telegram_payment_charge_id || "");
      if (!chargeId || processedCharges.has(chargeId)) return;

      const parsed = parseInvoicePayload(sp.invoice_payload);
      if (!parsed || Number(sp.total_amount) !== parsed.stars) return;

      processedCharges.add(chargeId);
      const payerId = ctx.from?.id || parsed.userId || null;

      if (parsed.nonce) {
        paidNonces.set(parsed.nonce, {
          chargeId,
          coins: parsed.coins,
          stars: parsed.stars,
          userId: payerId,
          paidAt: Date.now(),
        });
      }

      if (pool) {
        try {
          await Promise.all([ensureStarPaymentsSchema(), ensureWalletSchema()]);
        } catch {}
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const inserted = await client.query(
            `INSERT INTO star_payments (charge_id, nonce, user_id, coins, stars)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (charge_id) DO NOTHING
             RETURNING charge_id`,
            [chargeId, parsed.nonce || null, payerId, parsed.coins, parsed.stars]
          );
          if (inserted.rows.length > 0 && payerId) {
            await client.query(
              `INSERT INTO miniapp_wallets (user_id, coins, updated_at)
               VALUES ($1, $2, NOW())
               ON CONFLICT (user_id) DO UPDATE
               SET coins = miniapp_wallets.coins + EXCLUDED.coins,
                   updated_at = NOW()`,
              [String(payerId), parsed.coins]
            );
          }
          await client.query("COMMIT");
        } catch (dbErr) {
          await client.query("ROLLBACK").catch(() => {});
          console.error("[STARS] saving payment failed:", dbErr?.message || dbErr);
        } finally {
          client.release();
        }
      }

      await ctx.reply(
        `✅ تم استلام ${parsed.stars} نجمة بنجاح وإضافة ${parsed.coins} عملة إلى رصيدك في 𝒍𝒐𝒌𝒊.`
      );
    } catch (err) {
      console.error("[STARS] successful_payment failed:", err?.message || err);
    }
  });
}

import { InlineKeyboard } from "grammy";
import { pool } from "./db.js";
import { DEFAULT_BOT_USERNAME, isValidMiniGameId } from "./miniapp-catalog.js";
import { resolveGiftRecipient } from "./gifts.js";
import { addVipUser, isVipUser, listVipUsers, removeVipUser } from "./vip.js";
import { creditWalletCoins } from "./wallet.js";
import { resetAllWinPoints } from "./win-points.js";

export const TASKS_OWNER_ID = "8453977662";

const GAME_NAMES_AR = {
  pool: "بلياردو",
  chess: "شطرنج",
  darts: "سهام",
  chips: "الفيش",
  snowball: "كرة الثلج",
  connect4: "أربعة على التوالي",
  dots: "نقاط ومربعات",
  wordguess: "خمن الكلمة",
  numbersort: "ترتيب الأرقام",
  memory: "تطابق البطاقات",
  find: "المتشابه",
  numberguess: "تخمين الرقم",
  uno: "أونو",
  ultimatexo: "إكس أو المطورة",
  battleship: "معركة السفن",
  stacktower: "برج التوازن",
};

const GAME_NAME_TO_ID = Object.fromEntries(
  Object.entries(GAME_NAMES_AR).flatMap(([id, label]) => [
    [id.toLowerCase(), id],
    [label.toLowerCase(), id],
  ])
);

let schemaReadyPromise = null;
// In-memory pending prompt state per authorized admin user ID (private chat only)
const pendingAdminPrompts = new Map(); // userId -> { action: "add_admin" | "remove_admin" | "add_vip" | "remove_vip" | "coins_user" | "coins_amount", at: number, targetId?: string, targetLabel?: string }

export async function ensureTasksSchema() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS miniapp_tasks (
      id BIGSERIAL PRIMARY KEY,
      kind TEXT NOT NULL DEFAULT 'channel',
      title TEXT NOT NULL,
      target TEXT NOT NULL,
      reward_coins INTEGER NOT NULL DEFAULT 10,
      goal_count INTEGER NOT NULL DEFAULT 1,
      created_by BIGINT NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS miniapp_task_claims (
      task_id BIGINT NOT NULL REFERENCES miniapp_tasks(id) ON DELETE CASCADE,
      user_id BIGINT NOT NULL,
      claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (task_id, user_id)
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS miniapp_task_admins (
      user_id BIGINT PRIMARY KEY,
      added_by BIGINT NOT NULL,
      added_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS miniapp_task_progress (
      task_id BIGINT NOT NULL REFERENCES miniapp_tasks(id) ON DELETE CASCADE,
      user_id BIGINT NOT NULL,
      progress INTEGER NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (task_id, user_id)
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS miniapp_bot_subscribers (
      user_id BIGINT PRIMARY KEY,
      started_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

export async function recordBotSubscriber(userId) {
  const uid = String(userId || "").replace(/\D+/g, "");
  if (!uid || !(await ensureReady())) return;
  try {
    await pool.query(
      `INSERT INTO miniapp_bot_subscribers (user_id, started_at)
       VALUES ($1, NOW())
       ON CONFLICT (user_id) DO NOTHING`,
      [uid]
    );
  } catch (err) {
    console.warn("[TASKS] recordBotSubscriber failed:", err?.message || err);
  }
}

async function ensureReady() {
  if (!pool) return false;
  if (!schemaReadyPromise) {
    schemaReadyPromise = ensureTasksSchema().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  await schemaReadyPromise;
  return true;
}

export function isTasksOwner(userId) {
  return String(userId || "") === TASKS_OWNER_ID;
}

export async function isTasksAdmin(userId) {
  const uid = String(userId || "");
  if (!uid) return false;
  if (uid === TASKS_OWNER_ID) return true;
  if (!(await ensureReady())) return false;
  const res = await pool.query(
    `SELECT 1 FROM miniapp_task_admins WHERE user_id = $1 LIMIT 1`,
    [uid]
  );
  return res.rowCount > 0;
}

/**
 * Parses Arabic or Latin duration tokens:
 * ث / s (seconds), د / m (minutes), س / h (hours), ي / d (days)
 */
export function parseDurationMs(input) {
  if (typeof input !== "string") return null;
  const normalized = input
    .trim()
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/\s+/g, "");
  const m = normalized.match(/^(\d+)(ث|د|س|ي|ثانية|ثانيه|ثواني|دقيقة|دقيقه|دقائق|ساعة|ساعه|ساعات|يوم|أيام|ايام|s|m|h|d)$/i);
  if (!m) return null;
  const value = Number(m[1]);
  const unit = m[2].toLowerCase();
  if (!Number.isFinite(value) || value <= 0) return null;
  if (/^(ث|ثانية|ثانيه|ثواني|s)$/.test(unit)) return value * 1000;
  if (/^(د|دقيقة|دقيقه|دقائق|m)$/.test(unit)) return value * 60 * 1000;
  if (/^(س|ساعة|ساعه|ساعات|h)$/.test(unit)) return value * 60 * 60 * 1000;
  if (/^(ي|يوم|أيام|ايام|d)$/.test(unit)) return value * 24 * 60 * 60 * 1000;
  return null;
}

function parseCoinsAmount(input) {
  if (typeof input !== "string") return null;
  const normalized = input
    .trim()
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const m = normalized.match(/(\d+)/);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n) || n <= 0 || n > 100000) return null;
  return Math.floor(n);
}

function formatRemainingAr(expiresAt) {
  const diffMs = Math.max(0, new Date(expiresAt).getTime() - Date.now());
  const sec = Math.ceil(diffMs / 1000);
  if (sec < 60) return `${sec}ث`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}د`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}س`;
  const days = Math.floor(hr / 24);
  return `${days}ي`;
}

function buildTargetUrl(kind, target, botUsername = DEFAULT_BOT_USERNAME) {
  if (kind === "bot") {
    const cleanBot = String(botUsername || DEFAULT_BOT_USERNAME).replace(/^@/, "").trim() || DEFAULT_BOT_USERNAME;
    return `https://t.me/${cleanBot}?start=task`;
  }
  if (kind !== "channel") return null;
  const t = String(target || "").trim();
  if (/^@[A-Za-z0-9_]{4,}$/.test(t)) return `https://t.me/${t.slice(1)}`;
  if (/^https?:\/\/t\.me\//i.test(t)) return t;
  return null;
}

function buildMenuKeyboard(owner) {
  const kb = new InlineKeyboard()
    .text("📋 المهام النشطة", "tk:list")
    .row()
    .text("➕ مهمة قناة / قروب", "tk:help_ch")
    .text("🎮 مهمة لعبة", "tk:help_gm")
    .row()
    .text("🤖 مهمة اشتراك البوت", "tk:help_bot")
    .text("🗑 حذف مهمة", "tk:del_menu");
  if (owner) {
    kb.row()
      .text("💰 إضافة عملات لحساب", "tk:coins_add")
      .text("♻️ تصفير التوب", "tk:top_reset")
      .row()
      .text("👤 إضافة مسؤول", "tk:add_admin")
      .text("🚫 إزالة مسؤول", "tk:rem_admin")
      .row()
      .text("👑 قائمة الـ VIP", "tk:vip_list")
      .row()
      .text("➕ إضافة VIP", "tk:vip_add")
      .text("🚫 حذف VIP", "tk:vip_rem");
  }
  return kb;
}

function buildVipListPayload(vips) {
  const lines = [`👑 قائمة حسابات الـ VIP الحالية (${vips.length}):`, ""];
  const kb = new InlineKeyboard();
  for (const v of vips) {
    const userPart = v.username ? ` (@${v.username})` : "";
    const tag = v.permanent ? " — المالك (دائم)" : "";
    lines.push(`• ${v.name}${userPart}\n  ID: ${v.userId}${tag}`);
    if (!v.permanent) {
      kb.text(`🗑 إزالة ${v.name.slice(0, 18)} (${v.userId})`, `tk:vip_del:${v.userId}`).row();
    }
  }
  kb.text("➕ إضافة VIP", "tk:vip_add").text("🔄 تحديث", "tk:vip_list");
  return { text: lines.join("\n"), reply_markup: kb };
}

function getChannelHelpText() {
  return [
    "➕ *طريقة إضافة مهمة قناة أو قروب*",
    "",
    "أرسل في خاص البوت بهذا الشكل:",
    "`.مهمة @اسم_القناة`",
    "`30د`",
    "`50 عملة`",
    "",
    "• المدد المتاحة:",
    "  `60ث` = 60 ثانية",
    "  `30د` = 30 دقيقة",
    "  `2س` = ساعتين",
    "  `3ي` = 3 أيام",
    "",
    "⚠️ تأكد أن البوت مشرف (أدمن) في القناة أو القروب حتى يتحقق من انضمام اللاعبين.",
  ].join("\n");
}

function getGameHelpText() {
  return [
    "🎮 *طريقة إضافة مهمة لعب*",
    "",
    "أرسل في خاص البوت بهذا الشكل:",
    "`.مهمة لعب بلياردو 3`",
    "`2س`",
    "`40 عملة`",
    "",
    "• يمكنك استخدام اسم اللعبة أو معرفها:",
    "`بلياردو` / `شطرنج` / `سهام` / `الفيش` / `كرة الثلج` / `أربعة على التوالي` / `نقاط ومربعات` / `خمن الكلمة` / `ترتيب الأرقام` / `تطابق البطاقات` / `المتشابه` / `تخمين الرقم` / `أونو` / `إكس أو المطورة` / `معركة السفن` / `برج التوازن`",
    "",
    "أو اكتب `فوز` قبل اسم اللعبة ليُحتسب الفوز فقط:",
    "`.مهمة فوز شطرنج 2`",
    "`1ي`",
    "`60 عملة`",
  ].join("\n");
}

function getBotTaskHelpText() {
  return [
    "🤖 *طريقة إضافة مهمة اشتراك بالبوت*",
    "",
    "أرسل في خاص البوت بهذا الشكل:",
    "`.مهمة بوت`",
    "`3د`",
    "`20 عملة`",
    "",
    "• يحصل اللاعب على العملات بعد إرسال `/start` للبوت في الخاص ثم الضغط على «تحقق واستلم» داخل الميني آب.",
  ].join("\n");
}

export async function createTask({ kind, title, target, rewardCoins, goalCount = 1, durationMs, createdBy }) {
  if (!(await ensureReady())) {
    return { ok: false, error: "قاعدة البيانات غير متصلة حالياً." };
  }
  const expiresAt = new Date(Date.now() + durationMs);
  const res = await pool.query(
    `INSERT INTO miniapp_tasks (kind, title, target, reward_coins, goal_count, created_by, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [kind, title, target, rewardCoins, goalCount, String(createdBy), expiresAt]
  );
  return { ok: true, task: res.rows[0] };
}

async function parseAndCreateTaskFromText(text, authorId, botUsername = DEFAULT_BOT_USERNAME) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 3) return null;

  const first = lines[0];
  const durationMs = parseDurationMs(lines[1]);
  const rewardCoins = parseCoinsAmount(lines[2]);
  if (!durationMs || !rewardCoins) {
    return {
      ok: false,
      error: "تأكد من كتابة المدة (مثل 30د أو 2س أو 60ث أو 3ي) والجائزة (مثل 50 عملة) كل واحدة في سطر.",
    };
  }

  // Case 0: Bot subscription task ".مهمة بوت"
  if (/^\.مهمة\s+(?:بوت|البوت|اشتراك\s+بوت|بدء\s+البوت)$/i.test(first)) {
    const cleanBot = String(botUsername || DEFAULT_BOT_USERNAME).replace(/^@/, "").trim() || DEFAULT_BOT_USERNAME;
    return createTask({
      kind: "bot",
      title: "اشترك في البوت (أرسل /start)",
      target: `@${cleanBot}`,
      rewardCoins,
      goalCount: 1,
      durationMs,
      createdBy: authorId,
    });
  }

  // Case 1: Game task ".مهمة لعب بلياردو 3" or ".مهمة فوز شطرنج 2"
  const gameMatch = first.match(/^\.مهمة\s+(لعب|فوز)\s+(.+?)\s+(\d+)$/);
  if (gameMatch) {
    const modeWord = gameMatch[1]; // لعب | فوز
    const rawGame = gameMatch[2].trim().toLowerCase();
    const goalCount = Math.max(1, Math.min(100, Number(gameMatch[3])));
    const gameId = GAME_NAME_TO_ID[rawGame] || (isValidMiniGameId(rawGame) ? rawGame : null);
    if (!gameId) {
      return { ok: false, error: `اسم اللعبة غير معروف: ${gameMatch[2]}` };
    }
    const modeTag = modeWord === "فوز" ? "win" : "play";
    const gameLabel = GAME_NAMES_AR[gameId] || gameId;
    const title = modeWord === "فوز"
      ? `فُز في ${gameLabel} (${goalCount} مرات)`
      : `العب ${gameLabel} (${goalCount} مرات)`;
    return createTask({
      kind: "game",
      title,
      target: `${gameId}:${modeTag}`,
      rewardCoins,
      goalCount,
      durationMs,
      createdBy: authorId,
    });
  }

  // Case 2: Channel/group task ".مهمة @group" or ".مهمة https://t.me/group"
  const chMatch = first.match(/^\.مهمة\s+(@[A-Za-z0-9_]{4,}|https?:\/\/t\.me\/[A-Za-z0-9_+]+)$/i);
  if (chMatch) {
    let target = chMatch[1].trim();
    if (/^https?:\/\/t\.me\//i.test(target)) {
      const slug = target.replace(/^https?:\/\/t\.me\//i, "").split("?")[0];
      if (!slug.startsWith("+")) target = `@${slug}`;
    }
    return createTask({
      kind: "channel",
      title: `اشترك في ${target}`,
      target,
      rewardCoins,
      goalCount: 1,
      durationMs,
      createdBy: authorId,
    });
  }

  return null;
}

export async function listActiveTasksAdmin() {
  if (!(await ensureReady())) return [];
  const res = await pool.query(
    `SELECT * FROM miniapp_tasks
     WHERE expires_at > NOW()
     ORDER BY created_at DESC
     LIMIT 30`
  );
  return res.rows;
}

export async function handleTasksBotMessage(ctx) {
  if (ctx.chat?.type !== "private") return false;
  const text = typeof ctx.message?.text === "string" ? ctx.message.text.trim() : "";
  const uid = ctx.from?.id ? String(ctx.from.id) : "";
  if (!text || !uid) return false;

  const isTaskCmd =
    text === ".المهام" ||
    text === ".مهام" ||
    text.startsWith(".مهمة ") ||
    text.startsWith(".مهمة\n") ||
    text === ".مهمة";
  const pending = pendingAdminPrompts.get(uid);

  if (!isTaskCmd && !pending) return false;

  // Strictly silent ignore for unauthorized users
  const authorized = await isTasksAdmin(uid);
  if (!authorized) {
    pendingAdminPrompts.delete(uid);
    return false;
  }

  const owner = isTasksOwner(uid);

  // Handle pending interactive prompt input
  if (pending && !isTaskCmd) {
    pendingAdminPrompts.delete(uid);
    if (pending.action === "add_admin" || pending.action === "remove_admin") {
      if (!owner) return true; // silent ignore for non-owner
      const targetId = text.replace(/\D+/g, "");
      if (!/^\d{5,15}$/.test(targetId)) {
        await ctx.reply("❌ أرسل آيدي رقمي صحيح للحساب.");
        return true;
      }
      if (targetId === TASKS_OWNER_ID) {
        await ctx.reply("ℹ️ هذا هو حساب المالك الأساسي بالفعل.");
        return true;
      }
      await ensureReady();
      if (pending.action === "add_admin") {
        await pool.query(
          `INSERT INTO miniapp_task_admins (user_id, added_by) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING`,
          [targetId, uid]
        );
        await ctx.reply(`✅ تمت إضافة المسؤول \`${targetId}\` بنجاح. يمكنه الآن استخدام .المهام و .مهمة.`, {
          parse_mode: "Markdown",
        });
      } else {
        await pool.query(`DELETE FROM miniapp_task_admins WHERE user_id = $1`, [targetId]);
        await ctx.reply(`✅ تمت إزالة المسؤول \`${targetId}\`.`, { parse_mode: "Markdown" });
      }
      return true;
    }

    if (pending.action === "add_vip" || pending.action === "remove_vip") {
      if (!owner) return true; // silent ignore for non-owner
      if (pending.action === "add_vip") {
        const result = await addVipUser(text, uid, process.env.BOT_TOKEN);
        if (!result.ok) {
          await ctx.reply(`❌ ${result.error}`);
          return true;
        }
        const u = result.user;
        const label = u.username ? `${u.name} (@${u.username})` : u.name;
        const msg = result.alreadyVip
          ? `ℹ️ الحساب ${label}\nID: ${u.userId}\nهو بالفعل ضمن قائمة الـ VIP.`
          : `✅ تمت إضافة الحساب إلى الـ VIP بنجاح!\n• الحساب: ${label}\n• ID: ${u.userId}\n\nالتأثير فوري ومحفوظ في قاعدة البيانات.`;
        await ctx.reply(msg, { reply_markup: buildMenuKeyboard(true) });
        return true;
      } else {
        const result = await removeVipUser(text, process.env.BOT_TOKEN);
        if (!result.ok) {
          await ctx.reply(`❌ ${result.error}`);
          return true;
        }
        await ctx.reply(
          `✅ تمت إزالة الحساب ${result.userId} من قائمة الـ VIP.\nعاد حسابه عادياً فوراً.`,
          { reply_markup: buildMenuKeyboard(true) }
        );
        return true;
      }
    }
    if (pending.action === "coins_user") {
      if (!owner) return true; // silent ignore for non-owner
      const recipient = await resolveGiftRecipient(text, process.env.BOT_TOKEN);
      if (!recipient) {
        await ctx.reply("❌ لم يتم العثور على الحساب. تأكد من كتابة الآيدي الرقمي أو @username بشكل صحيح.");
        return true;
      }
      const targetLabel = recipient.username ? `${recipient.name} (@${recipient.username})` : recipient.name;
      if (await isVipUser(recipient.userId)) {
        await ctx.reply(
          `ℹ️ الحساب ${targetLabel}\nID: ${recipient.userId}\nهو حساب VIP بالفعل ولديه عملات لا نهائية.`,
          { reply_markup: buildMenuKeyboard(true) }
        );
        return true;
      }
      pendingAdminPrompts.set(uid, {
        action: "coins_amount",
        targetId: String(recipient.userId),
        targetLabel,
        at: Date.now(),
      });
      await ctx.reply(
        `💰 تم العثور على الحساب:\n• ${targetLabel}\n• ID: ${recipient.userId}\n\nأرسل الآن عدد العملات التي تريد إضافتها (مثال: 500):`
      );
      return true;
    }

    if (pending.action === "coins_amount") {
      if (!owner) return true; // silent ignore for non-owner
      const normalized = text.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).trim();
      const match = normalized.match(/^\d+$/);
      const amount = match ? Number(match[0]) : 0;
      if (!Number.isInteger(amount) || amount <= 0 || amount > 1000000) {
        await ctx.reply("❌ أرسل رقماً صحيحاً بين 1 و 1,000,000.");
        return true;
      }
      const targetId = String(pending.targetId || "");
      const targetLabel = pending.targetLabel || targetId;
      if (!targetId) {
        await ctx.reply("❌ انتهت صلاحية العملية. أعد المحاولة من زر «إضافة عملات لحساب».");
        return true;
      }
      const wallet = await creditWalletCoins(targetId, amount);
      await ctx.reply(
        [
          "✅ تمت إضافة العملات بنجاح!",
          `• الحساب: ${targetLabel}`,
          `• ID: ${targetId}`,
          `• المضاف: +${amount} عملة`,
          `• الرصيد الجديد: ${wallet.isInfinite ? "∞" : wallet.coins} عملة`,
        ].join("\n"),
        { reply_markup: buildMenuKeyboard(true) }
      );
      const botToken = process.env.BOT_TOKEN;
      if (botToken) {
        fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            chat_id: targetId,
            text: `🎁 تمت إضافة ${amount} عملة إلى رصيدك في الميني آب!\nرصيدك الحالي: ${wallet.isInfinite ? "∞" : wallet.coins} عملة.`,
          }),
        }).catch(() => {});
      }
      return true;
    }
  }

  if (text === ".المهام" || text === ".مهام") {
    const tasks = await listActiveTasksAdmin();
    const lines = [
      "📌 *لوحة إدارة المهام*",
      "",
      tasks.length
        ? `المهام النشطة حالياً: *${tasks.length}*`
        : "لا توجد مهام نشطة حالياً.",
      "",
      "اختر إجراء من الأزرار بالأسفل:",
    ];
    await ctx.reply(lines.join("\n"), {
      parse_mode: "Markdown",
      reply_markup: buildMenuKeyboard(owner),
    });
    return true;
  }

  if (text === ".مهمة") {
    await ctx.reply(
      getChannelHelpText() + "\n\n" + getGameHelpText() + "\n\n" + getBotTaskHelpText(),
      { parse_mode: "Markdown" }
    );
    return true;
  }

  const created = await parseAndCreateTaskFromText(
    text,
    uid,
    ctx.me?.username || DEFAULT_BOT_USERNAME
  );
  if (!created) {
    await ctx.reply(
      "⚠️ صيغة غير صحيحة.\n\n" + getChannelHelpText() + "\n\n" + getBotTaskHelpText(),
      { parse_mode: "Markdown" }
    );
    return true;
  }
  if (!created.ok) {
    await ctx.reply(`❌ ${created.error}`);
    return true;
  }
  const t = created.task;
  await ctx.reply(
    [
      "✅ *تمت إضافة المهمة بنجاح!*",
      `• العنوان: ${t.title}`,
      `• الجائزة: ${t.reward_coins} عملة`,
      `• المدة المتبقية: ${formatRemainingAr(t.expires_at)}`,
      "",
      "ستختفي تلقائياً من قائمة المهام فور انتهاء المدة.",
    ].join("\n"),
    { parse_mode: "Markdown" }
  );
  return true;
}

export async function handleTasksBotCallback(ctx) {
  const data = ctx.callbackQuery?.data || "";
  if (!data.startsWith("tk:")) return false;
  const uid = ctx.from?.id ? String(ctx.from.id) : "";
  if (!uid || !(await isTasksAdmin(uid))) {
    try { await ctx.answerCallbackQuery(); } catch {}
    return true; // silent ignore
  }
  const owner = isTasksOwner(uid);

  try {
    if (data === "tk:list") {
      const tasks = await listActiveTasksAdmin();
      if (!tasks.length) {
        await ctx.answerCallbackQuery();
        await ctx.reply("📭 لا توجد مهام نشطة حالياً.", {
          reply_markup: buildMenuKeyboard(owner),
        });
        return true;
      }
      const lines = ["📋 *المهام النشطة حالياً:*", ""];
      for (const t of tasks) {
        lines.push(`#${t.id} — *${t.title}* | ${t.reward_coins} عملة | متبقي ${formatRemainingAr(t.expires_at)}`);
      }
      await ctx.answerCallbackQuery();
      await ctx.reply(lines.join("\n"), {
        parse_mode: "Markdown",
        reply_markup: buildMenuKeyboard(owner),
      });
      return true;
    }

    if (data === "tk:help_ch") {
      await ctx.answerCallbackQuery();
      await ctx.reply(getChannelHelpText(), { parse_mode: "Markdown" });
      return true;
    }

    if (data === "tk:help_gm") {
      await ctx.answerCallbackQuery();
      await ctx.reply(getGameHelpText(), { parse_mode: "Markdown" });
      return true;
    }

    if (data === "tk:help_bot") {
      await ctx.answerCallbackQuery();
      await ctx.reply(getBotTaskHelpText(), { parse_mode: "Markdown" });
      return true;
    }

    if (data === "tk:del_menu") {
      const tasks = await listActiveTasksAdmin();
      await ctx.answerCallbackQuery();
      if (!tasks.length) {
        await ctx.reply("📭 لا توجد مهام لحذفها.");
        return true;
      }
      const kb = new InlineKeyboard();
      for (const t of tasks.slice(0, 15)) {
        kb.text(`🗑 #${t.id} ${t.title.slice(0, 26)}`, `tk:del:${t.id}`).row();
      }
      await ctx.reply("اختر المهمة التي تريد حذفها:", { reply_markup: kb });
      return true;
    }

    if (data.startsWith("tk:del:")) {
      const taskId = Number(data.slice("tk:del:".length));
      if (Number.isInteger(taskId) && taskId > 0) {
        await ensureReady();
        await pool.query(`DELETE FROM miniapp_tasks WHERE id = $1`, [taskId]);
      }
      await ctx.answerCallbackQuery({ text: "تم حذف المهمة ✅" });
      await ctx.reply(`🗑 تم حذف المهمة #${taskId}.`, {
        reply_markup: buildMenuKeyboard(owner),
      });
      return true;
    }

    if (data === "tk:add_admin" || data === "tk:rem_admin") {
      // Strictly owner-only!
      if (!owner) {
        await ctx.answerCallbackQuery();
        return true;
      }
      pendingAdminPrompts.set(uid, {
        action: data === "tk:add_admin" ? "add_admin" : "remove_admin",
        at: Date.now(),
      });
      await ctx.answerCallbackQuery();
      await ctx.reply(
        data === "tk:add_admin"
          ? "👤 أرسل الآن *الآيدي الرقمي* للحساب الذي تريد إضافته كمسؤول مهام:"
          : "🚫 أرسل الآن *الآيدي الرقمي* للحساب الذي تريد إزالته من مسؤولي المهام:",
        { parse_mode: "Markdown" }
      );
      return true;
    }

    if (
      data === "tk:vip_list" ||
      data === "tk:vip_add" ||
      data === "tk:vip_rem" ||
      data.startsWith("tk:vip_del:")
    ) {
      // Strictly owner-only! Silent ignore for delegated task admins & others
      if (!owner) {
        await ctx.answerCallbackQuery();
        return true;
      }

      if (data === "tk:vip_list") {
        const vips = await listVipUsers();
        const payload = buildVipListPayload(vips);
        await ctx.answerCallbackQuery();
        await ctx.reply(payload.text, { reply_markup: payload.reply_markup });
        return true;
      }

      if (data === "tk:vip_add") {
        pendingAdminPrompts.set(uid, { action: "add_vip", at: Date.now() });
        await ctx.answerCallbackQuery();
        await ctx.reply("👑 أرسل الآن آيدي الحساب الرقمي أو @username لإضافته إلى الـ VIP:");
        return true;
      }

      if (data === "tk:vip_rem") {
        const vips = await listVipUsers();
        const removable = vips.filter((v) => !v.permanent);
        pendingAdminPrompts.set(uid, { action: "remove_vip", at: Date.now() });
        await ctx.answerCallbackQuery();
        if (!removable.length) {
          await ctx.reply("ℹ️ لا توجد حسابات VIP قابلة للحذف حالياً (فقط المالك الأساسي).");
          return true;
        }
        const kb = new InlineKeyboard();
        for (const v of removable.slice(0, 20)) {
          kb.text(`🗑 ${v.name.slice(0, 18)} (${v.userId})`, `tk:vip_del:${v.userId}`).row();
        }
        await ctx.reply(
          "اختر الحساب الذي تريد حذفه من الـ VIP، أو أرسل الآيدي الرقمي / @username مباشرة:",
          { reply_markup: kb }
        );
        return true;
      }

      if (data.startsWith("tk:vip_del:")) {
        const targetId = data.slice("tk:vip_del:".length).trim();
        const result = await removeVipUser(targetId, process.env.BOT_TOKEN);
        if (!result.ok) {
          await ctx.answerCallbackQuery({ text: result.error, show_alert: true });
          return true;
        }
        await ctx.answerCallbackQuery({ text: "تم حذف الحساب من الـ VIP ✅" });
        const vips = await listVipUsers();
        const payload = buildVipListPayload(vips);
        await ctx.reply(
          `✅ تمت إزالة الحساب ${targetId} من الـ VIP.\n\n${payload.text}`,
          { reply_markup: payload.reply_markup }
        );
        return true;
      }
    }

    if (data === "tk:coins_add") {
      if (!owner) {
        await ctx.answerCallbackQuery();
        return true;
      }
      pendingAdminPrompts.set(uid, { action: "coins_user", at: Date.now() });
      await ctx.answerCallbackQuery();
      await ctx.reply("💰 أرسل الآن آيدي الحساب الرقمي أو @username لإضافة عملات له:");
      return true;
    }

    if (data === "tk:top_reset") {
      if (!owner) {
        await ctx.answerCallbackQuery();
        return true;
      }
      await ctx.answerCallbackQuery();
      const kb = new InlineKeyboard()
        .text("✅ تأكيد التصفير", "tk:top_reset_yes")
        .text("❌ إلغاء", "tk:top_reset_no");
      await ctx.reply(
        "⚠️ *تحذير: تصفير التوب بالكامل*\n\nهل أنت متأكد من تصفير نقاط الفوز لجميع اللاعبين في الميني آب؟\nسيبدأ الجميع من الصفر ولا يمكن التراجع عن هذه العملية.",
        { parse_mode: "Markdown", reply_markup: kb }
      );
      return true;
    }

    if (data === "tk:top_reset_yes") {
      if (!owner) {
        await ctx.answerCallbackQuery();
        return true;
      }
      const res = await resetAllWinPoints();
      await ctx.answerCallbackQuery({ text: res.ok ? "تم تصفير التوب ✅" : "تعذّر التصفير" });
      if (!res.ok) {
        await ctx.reply(`❌ ${res.error || "تعذّر تصفير التوب حالياً."}`, {
          reply_markup: buildMenuKeyboard(true),
        });
        return true;
      }
      await ctx.reply(
        `♻️ تم تصفير التوب بنجاح!\nتم حذف ${res.deletedRows ?? 0} سجل نقاط فوز، وبدأ جميع اللاعبين الآن من 0 نقطة.`,
        { reply_markup: buildMenuKeyboard(true) }
      );
      return true;
    }

    if (data === "tk:top_reset_no") {
      if (!owner) {
        await ctx.answerCallbackQuery();
        return true;
      }
      await ctx.answerCallbackQuery({ text: "تم الإلغاء" });
      await ctx.reply("تم إلغاء تصفير التوب.", { reply_markup: buildMenuKeyboard(true) });
      return true;
    }

    await ctx.answerCallbackQuery();
  } catch (err) {
    console.error("[TASKS] callback error:", err?.message || err);
    try { await ctx.answerCallbackQuery(); } catch {}
  }
  return true;
}

/**
 * Lists currently active (non-expired) tasks with viewer's claim status and progress.
 */
export async function listActiveTasksForUser(userId, botUsername = DEFAULT_BOT_USERNAME) {
  if (!(await ensureReady())) return [];
  const uid = userId ? String(userId) : null;
  const res = uid
    ? await pool.query(
        `SELECT t.*,
                (c.user_id IS NOT NULL) AS claimed,
                COALESCE(p.progress, 0) AS progress
         FROM miniapp_tasks t
         LEFT JOIN miniapp_task_claims c ON c.task_id = t.id AND c.user_id = $1
         LEFT JOIN miniapp_task_progress p ON p.task_id = t.id AND p.user_id = $1
         WHERE t.expires_at > NOW()
         ORDER BY (c.user_id IS NOT NULL) ASC, t.expires_at ASC
         LIMIT 40`,
        [uid]
      )
    : await pool.query(
        `SELECT t.*, FALSE AS claimed, 0 AS progress
         FROM miniapp_tasks t
         WHERE t.expires_at > NOW()
         ORDER BY t.expires_at ASC
         LIMIT 40`
      );

  return res.rows.map((r) => ({
    id: String(r.id),
    kind: r.kind,
    title: r.title,
    target: r.target,
    targetUrl: buildTargetUrl(r.kind, r.target, botUsername),
    rewardCoins: Number(r.reward_coins || 0),
    goalCount: Number(r.goal_count || 1),
    progress: Number(r.progress || 0),
    claimed: Boolean(r.claimed),
    expiresAt: r.expires_at instanceof Date ? r.expires_at.toISOString() : String(r.expires_at),
  }));
}

/**
 * Increments progress on active game tasks matching the completed game.
 */
export async function incrementGameTaskProgress(userId, gameId, outcome) {
  if (!userId || !gameId || !(await ensureReady())) return;
  const uid = String(userId);
  const won = outcome === "win";
  const targets = won ? [`${gameId}:play`, `${gameId}:win`] : [`${gameId}:play`];

  try {
    const res = await pool.query(
      `SELECT id FROM miniapp_tasks
       WHERE kind = 'game'
         AND target = ANY($1::text[])
         AND expires_at > NOW()`,
      [targets]
    );
    for (const row of res.rows) {
      await pool.query(
        `INSERT INTO miniapp_task_progress (task_id, user_id, progress, updated_at)
         VALUES ($1, $2, 1, NOW())
         ON CONFLICT (task_id, user_id) DO UPDATE
         SET progress = miniapp_task_progress.progress + 1,
             updated_at = NOW()`,
        [row.id, uid]
      );
    }
  } catch (err) {
    console.warn("[TASKS] incrementGameTaskProgress failed:", err?.message || err);
  }
}

async function verifyTelegramMembership(chatTarget, userId, botToken) {
  if (!botToken || !chatTarget || !userId) return false;
  try {
    const url = `https://api.telegram.org/bot${botToken}/getChatMember?chat_id=${encodeURIComponent(
      chatTarget
    )}&user_id=${encodeURIComponent(String(userId))}`;
    const res = await fetch(url);
    const json = await res.json();
    if (!json?.ok) return false;
    const status = json.result?.status;
    return ["creator", "administrator", "member", "restricted"].includes(status);
  } catch {
    return false;
  }
}

export async function claimTaskReward(userId, taskId, botToken = process.env.BOT_TOKEN) {
  const uid = String(userId || "");
  const tid = Number(taskId);
  if (!uid || !Number.isInteger(tid) || tid <= 0) {
    return { ok: false, error: "المهمة غير صالحة.", status: 400 };
  }
  if (!(await ensureReady())) {
    return { ok: false, error: "قاعدة البيانات غير متصلة حالياً.", status: 503 };
  }

  const taskRes = await pool.query(
    `SELECT * FROM miniapp_tasks WHERE id = $1 LIMIT 1`,
    [tid]
  );
  const task = taskRes.rows[0];
  if (!task) {
    return { ok: false, error: "المهمة غير موجودة أو تم حذفها.", status: 404 };
  }
  if (new Date(task.expires_at).getTime() <= Date.now()) {
    return { ok: false, error: "انتهت مدة هذه المهمة.", status: 410 };
  }

  // Already claimed?
  const claimedCheck = await pool.query(
    `SELECT 1 FROM miniapp_task_claims WHERE task_id = $1 AND user_id = $2 LIMIT 1`,
    [tid, uid]
  );
  if (claimedCheck.rowCount > 0) {
    return { ok: false, error: "لقد استلمت جائزة هذه المهمة بالفعل.", status: 409 };
  }

  if (task.kind === "channel") {
    const joined = await verifyTelegramMembership(task.target, uid, botToken);
    if (!joined) {
      return {
        ok: false,
        error: "لم نتحقق من اشتراكك بعد. انضم أولاً ثم اضغط تحقق واستلم.",
        status: 400,
      };
    }
  } else if (task.kind === "bot") {
    let started = false;
    try {
      const subRes = await pool.query(
        `SELECT 1 FROM miniapp_bot_subscribers WHERE user_id = $1 LIMIT 1`,
        [uid]
      );
      started = subRes.rowCount > 0;
    } catch {}
    if (!started) {
      try {
        const legacyRes = await pool.query(
          `SELECT 1 FROM developer_private_starts WHERE user_id = $1 LIMIT 1`,
          [uid]
        );
        started = legacyRes.rowCount > 0;
      } catch {}
    }
    if (!started) {
      return {
        ok: false,
        error: "لم نتحقق من اشتراكك بالبوت بعد. اضغط «افتح البوت» وأرسل /start ثم اضغط تحقق واستلم.",
        status: 400,
      };
    }
  } else if (task.kind === "game") {
    const progRes = await pool.query(
      `SELECT progress FROM miniapp_task_progress WHERE task_id = $1 AND user_id = $2 LIMIT 1`,
      [tid, uid]
    );
    const progress = Number(progRes.rows[0]?.progress || 0);
    if (progress < Number(task.goal_count || 1)) {
      return {
        ok: false,
        error: `التقدم الحالي ${progress}/${task.goal_count}. أكمل المطلوب أولاً.`,
        status: 400,
      };
    }
  }

  // Atomically claim + credit wallet coins
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const ins = await client.query(
      `INSERT INTO miniapp_task_claims (task_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT DO NOTHING
       RETURNING task_id`,
      [tid, uid]
    );
    if (ins.rowCount === 0) {
      await client.query("ROLLBACK");
      return { ok: false, error: "لقد استلمت جائزة هذه المهمة بالفعل.", status: 409 };
    }
    const wallet = await creditWalletCoins(uid, Number(task.reward_coins || 0), client);
    await client.query("COMMIT");
    return {
      ok: true,
      earned: Number(task.reward_coins || 0),
      wallet,
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("[TASKS] claimTaskReward failed:", err?.message || err);
    return { ok: false, error: "تعذّر تسليم الجائزة حالياً.", status: 500 };
  } finally {
    client.release();
  }
}

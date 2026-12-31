import "dotenv/config";
import crypto from "node:crypto";
import express from "express";
import helmet from "helmet";
import fs from "node:fs";
import path from "node:path";
import { createServer as createViteServer } from "vite";
import { createBot } from "./bot/bot.js";
import { ensureButtonColorsSchema } from "./bot/button-colors.js";
import { checkDatabase, pool } from "./bot/db.js";
import { flushPendingActivity } from "./bot/activity.js";
import { ensureModerationSchema } from "./bot/moderation-schema.js";
import { ensureProfileRepliesSchema } from "./bot/profile-replies-schema.js";
import { ensureEconomySchema } from "./bot/economy-schema.js";
import { ensureMandatorySubscriptionSchema } from "./bot/mandatory-subscription-schema.js";
import { ensureEmojiReactionSchema } from "./bot/emoji-reactions-schema.js";
import { ensureStartEditorSchema } from "./bot/start-editor-schema.js";
import { ensureDeveloperPanelSchema } from "./bot/developer-panel-schema.js";
import { ensureGamesManagerSchema } from "./bot/games-manager-schema.js";
import { ensureAiAssistantSchema } from "./bot/ai-assistant-schema.js";
import { ensureImageQuizSchema } from "./bot/image-quiz-schema.js";
import { ensureDemonNawafSchema } from "./bot/games/demon-nawaf.js";
import { startAccountClock } from "./bot/account-clock.js";
import { startAutoPrivateReply } from "./bot/auto-private-reply.js";
import { startMusicAccountReplies } from "./bot/music-account-replies.js";
import { startMusicAccountAi } from "./bot/music-account-ai.js";
import { telegramGamesBankStats } from "./bot/games/telegram-games.js";
import {
  calculateStarsForCoins,
  ensureStarPaymentsSchema,
  isPaymentConfirmed,
  isValidCoinPurchase,
} from "./bot/stars-payments.js";
import {
  DEFAULT_BOT_USERNAME,
  isValidMiniGameId,
} from "./bot/miniapp-catalog.js";
import {
  awardMatchCoins,
  ensureWalletSchema,
  equipWalletItem,
  getOrCreateWallet,
  purchaseWalletItem,
  unlockMedia,
} from "./bot/wallet.js";
import {
  ensureWinPointsSchema,
  getLeaderboardResetAt,
  getWinLeaderboard,
  recordGameWin,
} from "./bot/win-points.js";
import {
  ensureProfilesSchema,
  recordMatchStats,
  updateProfilePreferences,
  upsertMiniAppProfile,
} from "./bot/profiles.js";
import {
  checkRecipientOwnsItem,
  ensureGiftsSchema,
  getUserGifts,
  resolveGiftRecipient,
  sendGift,
} from "./bot/gifts.js";
import {
  claimTaskReward,
  ensureTasksSchema,
  incrementGameTaskProgress,
  listActiveTasksForUser,
} from "./bot/tasks.js";
import { ensureVipSchema } from "./bot/vip.js";
import {
  ensureInlineMatchesSchema,
  getMatchRoom,
  startInlineMatchExpiryWatcher,
} from "./bot/inline-games.js";
import { isValidGameCoverId, renderGameCoverAsset } from "./bot/game-covers.js";
import { attachRealtimeServer, getRealtimeStats } from "./bot/realtime-server.js";

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === "production";

let botState: "disabled" | "starting" | "running" | "error" = "disabled";
let botUsername: string | null = DEFAULT_BOT_USERNAME;
let botFirstName: string | null = null;
let botUserId: number | null = null;
let botError: string | null = null;

function countJsonEntries(relPath: string): number {
  try {
    const full = path.resolve(process.cwd(), relPath);
    if (!fs.existsSync(full)) return 0;
    const data = JSON.parse(fs.readFileSync(full, "utf8"));
    return Array.isArray(data) ? data.length : 0;
  } catch {
    return 0;
  }
}

function verifyTelegramInitData(initData: string): { id: number; first_name?: string; last_name?: string; username?: string; photo_url?: string } | null {
  const token = process.env.BOT_TOKEN;
  if (!initData || !token) return null;
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get("hash");
    if (!hash) return null;
    params.delete("hash");
    const dataCheckString = [...params.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join("\n");
    const secretKey = crypto.createHmac("sha256", "WebAppData").update(token).digest();
    const calculated = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
    const left = Buffer.from(calculated, "hex");
    const right = Buffer.from(hash, "hex");
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
    const authDate = Number(params.get("auth_date"));
    if (!Number.isFinite(authDate) || Math.abs(Date.now() / 1000 - authDate) > 86400) return null;
    const user = JSON.parse(params.get("user") || "{}");
    return user?.id ? user : null;
  } catch {
    return null;
  }
}

async function initSchemas() {
  if (!pool) {
    console.log("[DB] DATABASE_URL is not set — running without persistent PostgreSQL.");
    return;
  }
  try {
    await checkDatabase();
    console.log("[DB] Connected to PostgreSQL via DATABASE_URL.");
  } catch (error) {
    console.error("[DB] Connection check failed:", (error as Error)?.message || error);
    return;
  }
  const tasks = [
    ["button_colors", ensureButtonColorsSchema],
    ["moderation", ensureModerationSchema],
    ["profile_replies", ensureProfileRepliesSchema],
    ["economy", ensureEconomySchema],
    ["mandatory_subscription", ensureMandatorySubscriptionSchema],
    ["emoji_reactions", ensureEmojiReactionSchema],
    ["start_editor", ensureStartEditorSchema],
    ["developer_panel", ensureDeveloperPanelSchema],
    ["games_manager", ensureGamesManagerSchema],
    ["ai_assistant", ensureAiAssistantSchema],
    ["image_quiz", ensureImageQuizSchema],
    ["demon_nawaf", ensureDemonNawafSchema],
    ["star_payments", ensureStarPaymentsSchema],
    ["miniapp_vip_users", ensureVipSchema],
    ["miniapp_wallets", ensureWalletSchema],
    ["miniapp_game_wins", ensureWinPointsSchema],
    ["miniapp_profiles", ensureProfilesSchema],
    ["miniapp_gifts", ensureGiftsSchema],
    ["miniapp_tasks", ensureTasksSchema],
    ["miniapp_matches", ensureInlineMatchesSchema],
  ] as const;

  let okCount = 0;
  await Promise.all(
    tasks.map(async ([name, fn]) => {
      try {
        await fn();
        okCount += 1;
      } catch (error) {
        console.error(`[SCHEMA] ${name} init failed:`, (error as Error)?.message || error);
      }
    })
  );
  console.log(`[DB] Schemas ready (${okCount}/${tasks.length}).`);
}

async function startServer() {
  const app = express();
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(express.json({ limit: "4mb" }));

  // Health & status API routes (NO Mini App routes)
  app.get("/health", (_req, res) => {
    res.status(200).send("Bot server is running");
  });

  app.get("/api/health/db", async (_req, res) => {
    try {
      const result = await checkDatabase();
      res.json({ ok: true, database: result });
    } catch (error) {
      res.status(503).json({
        ok: false,
        database: { configured: Boolean(pool) },
        error: "Database unavailable",
      });
    }
  });

  app.get("/api/status", async (_req, res) => {
    let dbConnected = false;
    const dbConfigured = Boolean(process.env.DATABASE_URL);
    if (dbConfigured && pool) {
      try {
        await checkDatabase();
        dbConnected = true;
      } catch {
        dbConnected = false;
      }
    }

    res.json({
      ok: true,
      bot: {
        state: botState,
        tokenConfigured: Boolean(process.env.BOT_TOKEN),
        pollingEnabled: process.env.ENABLE_TELEGRAM_BOT !== "false",
        username: botUsername,
        firstName: botFirstName,
        error: botError,
      },
      database: {
        configured: dbConfigured,
        connected: dbConnected,
      },
      env: {
        BOT_TOKEN: Boolean(process.env.BOT_TOKEN),
        DATABASE_URL: Boolean(process.env.DATABASE_URL),
        GEMINI_API_KEY: Boolean(process.env.GEMINI_API_KEY),
        YOUTUBE_API_KEY: Boolean(process.env.YOUTUBE_API_KEY),
        API_ID: Boolean(process.env.API_ID),
        API_HASH: Boolean(process.env.API_HASH),
        SESSION_STRING: Boolean(process.env.SESSION_STRING),
        OWNER_ID: Boolean(process.env.OWNER_ID),
      },
      stats: {
        quranWords: countJsonEntries("bot/games/assets/quran-words.json"),
        keyboardWords: countJsonEntries("bot/games/assets/keyboard/words.json"),
        imageChallenges: telegramGamesBankStats,
        internalGamesCount: 19,
        miniAppIncluded: true,
        realtime: getRealtimeStats(),
      },
    });
  });

  app.get("/api/game-cover/:file", (req, res) => {
    const raw = String(req.params.file || "").replace(/\.(png|jpe?g)$/i, "");
    if (!isValidGameCoverId(raw)) {
      res.status(404).end();
      return;
    }
    try {
      const asset = renderGameCoverAsset(raw);
      if (!asset) {
        res.status(404).end();
        return;
      }
      res.setHeader("Content-Type", asset.contentType);
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(asset.buf);
    } catch {
      res.status(500).end();
    }
  });

  app.post("/api/miniapp/data", async (req, res) => {
    const verifiedUser = verifyTelegramInitData(String(req.body?.initData || ""));
    let leaderboard: Array<{ userId: string; name: string; username: string | null; points: number; rank: number }> = [];
    let me: { points: number; balance: number; rank: number | null } | null = null;
    let wallet: Awaited<ReturnType<typeof getOrCreateWallet>> | null = null;
    let profile: Awaited<ReturnType<typeof upsertMiniAppProfile>> | null = null;

    let leaderboardResetAt: string | null = null;
    if (pool) {
      try {
        const [winBoard, userWallet, userProfile, resetAt] = await Promise.all([
          getWinLeaderboard({
            gameId: "all",
            viewerUserId: verifiedUser?.id || null,
            limit: 15,
          }).catch(() => ({ gameId: "all", leaderboard: [], me: verifiedUser?.id ? { points: 0, rank: null } : null })),
          verifiedUser?.id ? getOrCreateWallet(verifiedUser.id).catch(() => null) : Promise.resolve(null),
          verifiedUser?.id ? upsertMiniAppProfile(verifiedUser).catch(() => null) : Promise.resolve(null),
          getLeaderboardResetAt().catch(() => null),
        ]);
        leaderboard = winBoard.leaderboard;
        wallet = userWallet;
        profile = userProfile;
        leaderboardResetAt = resetAt;
        if (verifiedUser?.id) {
          const balRes = userWallet
            ? { rows: [] }
            : await pool
                .query("SELECT robbery_balance FROM bank_accounts WHERE user_id = $1", [verifiedUser.id])
                .catch(() => ({ rows: [] }));
          me = {
            points: winBoard.me?.points ?? 0,
            balance: userWallet?.coins ?? Number(balRes.rows[0]?.robbery_balance ?? 0),
            rank: winBoard.me?.rank ?? null,
          };
        }
      } catch {
        if (verifiedUser?.id) {
          wallet = await getOrCreateWallet(verifiedUser.id).catch(() => null);
          me = { points: 0, balance: wallet?.coins ?? 0, rank: null };
        }
      }
    } else if (verifiedUser?.id) {
      wallet = await getOrCreateWallet(verifiedUser.id).catch(() => null);
    }

    res.json({
      ok: true,
      botUsername: botUsername || DEFAULT_BOT_USERNAME,
      botFirstName,
      botPhotoUrl: botUserId ? "/api/bot-avatar" : null,
      databaseConnected: Boolean(pool),
      leaderboard,
      leaderboardResetAt,
      me,
      wallet,
      profile,
    });
  });

  app.get("/api/miniapp/player-banner/:userId", async (req, res) => {
    const userId = String(req.params.userId || "").trim();
    if (!/^\d{5,15}$/.test(userId) || !pool) {
      res.status(404).end();
      return;
    }
    try {
      const r = await pool.query(
        `SELECT custom_banner FROM miniapp_profiles WHERE user_id = $1 LIMIT 1`,
        [userId]
      );
      const dataUrl = r.rows[0]?.custom_banner;
      if (typeof dataUrl !== "string" || !dataUrl) {
        res.status(404).end();
        return;
      }
      const match = dataUrl.match(
        /^data:(image\/(?:png|jpeg|jpg|webp|gif)|video\/(?:mp4|webm));base64,(.+)$/i
      );
      if (!match) {
        res.status(404).end();
        return;
      }
      const contentType = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
      const buf = Buffer.from(match[2], "base64");
      res.setHeader("Content-Type", contentType);
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Cache-Control", "public, max-age=300");
      res.send(buf);
    } catch {
      res.status(404).end();
    }
  });

  app.post("/api/miniapp/profile", async (req, res) => {
    const verifiedUser = verifyTelegramInitData(String(req.body?.initData || ""));
    if (!verifiedUser?.id) {
      res.status(401).json({ ok: false, error: "يرجى فتح التطبيق من داخل تيليجرام." });
      return;
    }
    if (!pool) {
      res.status(503).json({ ok: false, error: "قاعدة البيانات غير متصلة حالياً." });
      return;
    }
    try {
      const hasBannerUpdate = Object.hasOwn(req.body || {}, "customBanner");
      const settingNonEmptyBanner =
        hasBannerUpdate && req.body.customBanner !== null && req.body.customBanner !== "";
      if (settingNonEmptyBanner) {
        const wallet = await getOrCreateWallet(verifiedUser.id);
        if (!wallet.mediaUnlocked && !wallet.isInfinite) {
          res.status(403).json({
            ok: false,
            error: "إضافة الخلفيات ضمن حزمة الخلفيات والفيديو والصور المتحركة (70 عملة لمرة واحدة).",
            requiresMediaUnlock: true,
          });
          return;
        }
      }
      const profile = await updateProfilePreferences(verifiedUser.id, {
        lang: req.body?.lang,
        theme: req.body?.theme,
        chatPrivacy: req.body?.chatPrivacy,
        ...(Object.hasOwn(req.body || {}, "customAvatar")
          ? { customAvatar: req.body.customAvatar }
          : {}),
        ...(hasBannerUpdate
          ? { customBanner: req.body.customBanner }
          : {}),
      });
      res.json({ ok: true, profile });
    } catch {
      res.status(500).json({ ok: false, error: "تعذّر حفظ بيانات الحساب." });
    }
  });

  app.post("/api/miniapp/leaderboard", async (req, res) => {
    const verifiedUser = verifyTelegramInitData(String(req.body?.initData || ""));
    const rawGameId = typeof req.body?.gameId === "string" ? req.body.gameId.trim().toLowerCase() : "all";
    const gameId = rawGameId && rawGameId !== "all" && isValidMiniGameId(rawGameId) ? rawGameId : "all";
    try {
      const [result, leaderboardResetAt] = await Promise.all([
        getWinLeaderboard({
          gameId,
          viewerUserId: verifiedUser?.id || null,
          limit: 15,
        }),
        getLeaderboardResetAt().catch(() => null),
      ]);
      res.json({
        ok: true,
        gameId: result.gameId,
        databaseConnected: Boolean(pool),
        leaderboard: result.leaderboard,
        leaderboardResetAt,
        me: result.me,
      });
    } catch {
      res.json({
        ok: true,
        gameId,
        databaseConnected: Boolean(pool),
        leaderboard: [],
        leaderboardResetAt: null,
        me: verifiedUser?.id ? { points: 0, rank: null } : null,
      });
    }
  });

  app.post("/api/miniapp/purchase", async (req, res) => {
    const verifiedUser = verifyTelegramInitData(String(req.body?.initData || ""));
    if (!verifiedUser?.id) {
      res.status(401).json({ ok: false, error: "يرجى فتح التطبيق من داخل تيليجرام لإتمام الشراء." });
      return;
    }
    const kind = String(req.body?.kind || "");
    const itemId = String(req.body?.itemId || "");
    const result = await purchaseWalletItem(verifiedUser.id, kind, itemId);
    res.status(result.ok ? 200 : result.status || 400).json(result);
  });

  app.post("/api/miniapp/equip", async (req, res) => {
    const verifiedUser = verifyTelegramInitData(String(req.body?.initData || ""));
    if (!verifiedUser?.id) {
      res.status(401).json({ ok: false, error: "يرجى فتح التطبيق من داخل تيليجرام." });
      return;
    }
    const kind = String(req.body?.kind || "");
    const itemId = req.body?.itemId === null ? null : String(req.body?.itemId || "");
    const result = await equipWalletItem(verifiedUser.id, kind, itemId);
    res.status(result.ok ? 200 : result.status || 400).json(result);
  });

  app.post("/api/miniapp/media-unlock", async (req, res) => {
    const verifiedUser = verifyTelegramInitData(String(req.body?.initData || ""));
    if (!verifiedUser?.id) {
      res.status(401).json({ ok: false, error: "يرجى فتح التطبيق من داخل تيليجرام." });
      return;
    }
    const result = await unlockMedia(verifiedUser.id);
    res.status(result.ok ? 200 : result.status || 400).json(result);
  });

  app.post("/api/miniapp/gift/lookup", async (req, res) => {
    const verifiedUser = verifyTelegramInitData(String(req.body?.initData || ""));
    if (!verifiedUser?.id) {
      res.status(401).json({ ok: false, error: "يرجى فتح التطبيق من داخل تيليجرام." });
      return;
    }
    const query = String(req.body?.query || "").trim();
    if (!query) {
      res.status(400).json({ ok: false, error: "اكتب آيدي الحساب أو اليوزر." });
      return;
    }
    const recipient = await resolveGiftRecipient(query, process.env.BOT_TOKEN);
    if (!recipient) {
      res.status(404).json({ ok: false, error: "لم يتم العثور على الحساب." });
      return;
    }
    const kind = typeof req.body?.kind === "string" ? req.body.kind.trim() : "";
    const itemId = typeof req.body?.itemId === "string" ? req.body.itemId.trim() : "";
    let alreadyOwned = false;
    let isVip = false;
    let alreadyOwnedMessage: string | null = null;
    if (kind && itemId) {
      const ownership = await checkRecipientOwnsItem(recipient.userId, kind, itemId);
      isVip = Boolean(ownership.isVip);
      alreadyOwned = Boolean(ownership.owned || ownership.isVip);
      if (isVip) {
        alreadyOwnedMessage = `${recipient.name} لديه حساب VIP ويملك جميع الأغراض والاشتراك بالفعل.`;
      } else if (alreadyOwned) {
        alreadyOwnedMessage =
          kind === "media"
            ? `${recipient.name} مشترك في حزمة الخلفيات والفيديو بالفعل.`
            : `${recipient.name} معه هذا الغرض بالفعل.`;
      }
    }
    res.json({ ok: true, recipient, alreadyOwned, isVip, alreadyOwnedMessage });
  });

  app.post("/api/miniapp/gift/send", async (req, res) => {
    const verifiedUser = verifyTelegramInitData(String(req.body?.initData || ""));
    if (!verifiedUser?.id) {
      res.status(401).json({ ok: false, error: "يرجى فتح التطبيق من داخل تيليجرام." });
      return;
    }
    const result = await sendGift({
      sender: verifiedUser,
      recipientQuery: String(req.body?.recipientQuery || ""),
      kind: String(req.body?.kind || ""),
      itemId: String(req.body?.itemId || ""),
      itemName: String(req.body?.itemName || ""),
      previewDataUrl: typeof req.body?.previewDataUrl === "string" ? req.body.previewDataUrl : null,
      botToken: process.env.BOT_TOKEN,
    });
    res.status(result.ok ? 200 : result.status || 400).json(result);
  });

  app.post("/api/miniapp/gifts", async (req, res) => {
    const verifiedUser = verifyTelegramInitData(String(req.body?.initData || ""));
    if (!verifiedUser?.id) {
      res.json({ ok: true, gifts: [] });
      return;
    }
    try {
      const gifts = await getUserGifts(verifiedUser.id);
      res.json({ ok: true, gifts });
    } catch {
      res.json({ ok: true, gifts: [] });
    }
  });

  app.post("/api/miniapp/tasks", async (req, res) => {
    const verifiedUser = verifyTelegramInitData(String(req.body?.initData || ""));
    try {
      const tasks = await listActiveTasksForUser(
        verifiedUser?.id || null,
        botUsername || DEFAULT_BOT_USERNAME
      );
      res.json({ ok: true, tasks });
    } catch {
      res.json({ ok: true, tasks: [] });
    }
  });

  app.post("/api/miniapp/tasks/claim", async (req, res) => {
    const verifiedUser = verifyTelegramInitData(String(req.body?.initData || ""));
    if (!verifiedUser?.id) {
      res.status(401).json({ ok: false, error: "يرجى فتح التطبيق من داخل تيليجرام." });
      return;
    }
    const result = await claimTaskReward(verifiedUser.id, req.body?.taskId, process.env.BOT_TOKEN);
    res.status(result.ok ? 200 : result.status || 400).json(result);
  });

  app.post("/api/miniapp/match-reward", async (req, res) => {
    const verifiedUser = verifyTelegramInitData(String(req.body?.initData || ""));
    if (!verifiedUser?.id) {
      res.status(401).json({ ok: false, earned: 0 });
      return;
    }
    const outcome = String(req.body?.outcome || "");
    const surrenderStage = String(req.body?.surrenderStage || "none");
    const rawGameId = typeof req.body?.gameId === "string" ? req.body.gameId.trim().toLowerCase() : "";
    const gameId = isValidMiniGameId(rawGameId) ? rawGameId : "";
    if (!["win", "loss", "draw"].includes(outcome)) {
      res.status(400).json({ ok: false, earned: 0 });
      return;
    }
    try {
      const qualifiesForWin =
        outcome === "win" && surrenderStage !== "early" && surrenderStage !== "mid";
      const [result, winResult, profile] = await Promise.all([
        awardMatchCoins(verifiedUser.id, outcome, surrenderStage),
        qualifiesForWin && gameId
          ? recordGameWin(verifiedUser, gameId).catch(() => ({ recorded: false, wins: 0 }))
          : Promise.resolve({ recorded: false, wins: 0 }),
        recordMatchStats(verifiedUser, outcome, surrenderStage).catch(() => null),
        gameId ? incrementGameTaskProgress(verifiedUser.id, gameId, outcome).catch(() => {}) : Promise.resolve(),
      ]);
      res.json({
        ok: true,
        earned: result.earned,
        winPointAdded: winResult.recorded ? 1 : 0,
        gameId: gameId || null,
        wallet: result.wallet,
        profile,
      });
    } catch {
      res.status(500).json({ ok: false, earned: 0 });
    }
  });

  app.post("/api/miniapp/match-room", async (req, res) => {
    const roomId = String(req.body?.roomId || "").trim();
    if (!/^[a-f0-9]{6,32}$/i.test(roomId)) {
      res.status(400).json({ ok: false, error: "Invalid room id" });
      return;
    }
    try {
      const room = await getMatchRoom(roomId);
      if (!room) {
        res.status(404).json({ ok: false, error: "Room not found" });
        return;
      }
      res.json({
        ok: true,
        room: {
          roomId: room.roomId,
          gameId: room.gameId,
          creatorId: room.creatorId,
          creatorName: room.creatorName,
          opponentId: room.opponentId,
          opponentName: room.opponentName,
          status: room.status,
        },
      });
    } catch {
      res.status(500).json({ ok: false, error: "Failed to load room" });
    }
  });

  // Telegram Stars coin purchase — invoices are created via BOT_TOKEN so 100% of Stars go to that bot.
  app.post("/api/stars/create-invoice", async (req, res) => {
    const token = process.env.BOT_TOKEN;
    if (!token) {
      res.status(503).json({
        ok: false,
        error: "أضف توكن البوت (BOT_TOKEN) في إعدادات السيرفر لتصل النجوم مباشرة إلى بوتك.",
      });
      return;
    }

    const coins = Number(req.body?.coins);
    if (!isValidCoinPurchase(coins)) {
      res.status(400).json({
        ok: false,
        error: "الكمية غير صالحة. العرض الخاص 50 عملة بنجمة واحدة، أو الباقات من 100 إلى 800 عملة.",
      });
      return;
    }

    const verifiedUser = verifyTelegramInitData(String(req.body?.initData || ""));
    if (!verifiedUser?.id) {
      res.status(401).json({ ok: false, error: "تعذّر التحقق من حساب تيليجرام. افتح المتجر من داخل البوت." });
      return;
    }
    const stars = calculateStarsForCoins(coins);
    const nonce = crypto.randomBytes(10).toString("hex");
    const payload = JSON.stringify({
      k: "lc",
      c: coins,
      s: stars,
      u: verifiedUser?.id || 0,
      n: nonce,
    });

    try {
      const tgRes = await fetch(`https://api.telegram.org/bot${token}/createInvoiceLink`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: `شراء ${coins} عملة`,
          description: `إضافة ${coins} عملة إلى رصيدك في ألعاب 𝒍𝒐𝒌𝒊`,
          payload,
          provider_token: "",
          currency: "XTR",
          prices: [{ label: `${coins} عملة`, amount: stars }],
        }),
      });
      const tgJson = (await tgRes.json()) as {
        ok?: boolean;
        result?: string;
        description?: string;
      };
      if (!tgJson?.ok || !tgJson?.result) {
        res.status(502).json({
          ok: false,
          error: tgJson?.description || "تعذّر إنشاء فاتورة نجوم تيليجرام.",
        });
        return;
      }
      res.json({
        ok: true,
        invoiceLink: tgJson.result,
        nonce,
        coins,
        stars,
        botUsername,
      });
    } catch {
      res.status(502).json({
        ok: false,
        error: "تعذّر الاتصال بخوادم تيليجرام لإنشاء الفاتورة.",
      });
    }
  });

  app.post("/api/stars/verify-payment", async (req, res) => {
    const nonce = String(req.body?.nonce || "").trim();
    if (!nonce || nonce.length > 64) {
      res.status(400).json({ ok: false, confirmed: false });
      return;
    }
    const verifiedUser = verifyTelegramInitData(String(req.body?.initData || ""));
    const userId = verifiedUser?.id || null;

    const mem = isPaymentConfirmed(nonce, userId);
    if (mem) {
      if (mem.userId && (!userId || String(mem.userId) !== String(userId))) {
        res.status(403).json({ ok: false, confirmed: false });
        return;
      }
      const wallet = userId ? await getOrCreateWallet(userId).catch(() => null) : null;
      res.json({ ok: true, confirmed: true, coins: mem.coins, stars: mem.stars, wallet });
      return;
    }

    if (pool) {
      try {
        const result = userId
          ? await pool.query(
              "SELECT coins, stars, user_id FROM star_payments WHERE nonce = $1 AND user_id = $2 LIMIT 1",
              [nonce, userId]
            )
          : await pool.query(
              "SELECT coins, stars, user_id FROM star_payments WHERE nonce = $1 AND (user_id IS NULL OR user_id = 0) LIMIT 1",
              [nonce]
            );
        if (result.rows[0]) {
          const wallet = userId ? await getOrCreateWallet(userId).catch(() => null) : null;
          res.json({
            ok: true,
            confirmed: true,
            coins: Number(result.rows[0].coins),
            stars: Number(result.rows[0].stars),
            wallet,
          });
          return;
        }
      } catch {}
    }

    res.json({ ok: true, confirmed: false });
  });

  app.get("/api/bot-avatar", async (_req, res) => {
    const token = process.env.BOT_TOKEN;
    if (!token || !botUserId) {
      res.status(404).end();
      return;
    }
    try {
      const photosRes = await fetch(
        `https://api.telegram.org/bot${token}/getUserProfilePhotos?user_id=${botUserId}&limit=1`
      );
      const photosJson = (await photosRes.json()) as {
        ok?: boolean;
        result?: { photos?: Array<Array<{ file_id: string }>> };
      };
      const sizes = photosJson?.result?.photos?.[0];
      const fileId = sizes?.[sizes.length - 1]?.file_id;
      if (!fileId) {
        res.status(404).end();
        return;
      }
      const fileRes = await fetch(
        `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`
      );
      const fileJson = (await fileRes.json()) as {
        ok?: boolean;
        result?: { file_path?: string };
      };
      const filePath = fileJson?.result?.file_path;
      if (!filePath) {
        res.status(404).end();
        return;
      }
      const imgRes = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`);
      if (!imgRes.ok) {
        res.status(404).end();
        return;
      }
      const contentType = imgRes.headers.get("content-type") || "image/jpeg";
      const buf = Buffer.from(await imgRes.arrayBuffer());
      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "public, max-age=1800");
      res.send(buf);
    } catch {
      res.status(404).end();
    }
  });

  // Mount Vite dev server or serve production build
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Nawaf Bot server listening on http://0.0.0.0:${PORT}`);
  });
  const wss = attachRealtimeServer(server);

  // Initialize database schemas if DATABASE_URL is configured
  initSchemas().catch((error) => console.error("[SCHEMA] Initialization error:", error));

  // Optional personal-account background modules (gracefully skip when env vars are missing)
  if (process.env.API_ID && process.env.API_HASH && process.env.SESSION_STRING) {
    startAccountClock().catch(() => console.error("[ACCOUNT CLOCK] Startup failed."));
    startAutoPrivateReply().catch(() => console.error("[AUTO REPLY] Startup failed."));
    startMusicAccountReplies().catch(() => console.error("[MUSIC ACCOUNT REPLIES] Startup failed."));
    startMusicAccountAi().catch(() => console.error("[MUSIC ACCOUNT AI] Startup failed."));
  }

  // Start Telegram Bot polling when BOT_TOKEN is set
  const botEnabled = process.env.ENABLE_TELEGRAM_BOT !== "false";
  const bot = botEnabled && process.env.BOT_TOKEN ? createBot() : null;

  if (!process.env.BOT_TOKEN) {
    botState = "disabled";
    console.log("BOT_TOKEN is not set — dashboard is running, Telegram polling paused.");
  } else if (!botEnabled) {
    botState = "disabled";
    console.log("ENABLE_TELEGRAM_BOT=false — Telegram polling disabled.");
  } else if (bot) {
    botState = "starting";
    const startPolling = async () => {
      while (true) {
        try {
          await bot.start({
            onStart: (botInfo) => {
              botState = "running";
              botUsername = botInfo.username || null;
              botFirstName = botInfo.first_name || null;
              botUserId = botInfo.id || null;
              botError = null;
              console.log(`Telegram polling started as @${botInfo.username}.`);
              startInlineMatchExpiryWatcher(bot);
              const appUrl = (process.env.APP_URL || "").trim();
              if (appUrl.startsWith("https://")) {
                bot.api
                  .setChatMenuButton({
                    menu_button: {
                      type: "web_app",
                      text: "𝒍𝒐𝒌𝒊",
                      web_app: { url: appUrl },
                    },
                  })
                  .catch((err) => {
                    console.warn("Could not set chat menu button:", err?.description || err?.message);
                  });
              }
            },
          });
          return;
        } catch (error: any) {
          const description = error?.description || error?.message || String(error);
          const conflict = error?.error_code === 409 || /409|terminated by other getUpdates request/i.test(description);
          botState = "error";
          botError = description;
          console.error("Telegram polling failed:", description);
          if (!conflict) return;
          try {
            await bot.stop();
          } catch {}
          await new Promise((resolve) => setTimeout(resolve, 10000));
        }
      }
    };
    startPolling().catch((error) => {
      botState = "error";
      botError = error?.message || String(error);
      console.error("Telegram polling restart failed:", error);
    });
  }

  async function shutdown(signal: string) {
    console.log(`${signal} received; shutting down.`);
    if (bot) {
      try {
        await bot.stop();
      } catch {}
    }
    try {
      await flushPendingActivity();
    } catch {}
    try {
      wss.close();
    } catch {}
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 8000).unref();
  }

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

startServer().catch((error) => {
  console.error("Fatal server startup error:", error);
  process.exit(1);
});

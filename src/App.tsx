import { useCallback, useEffect, useState } from "react";
import { POOL_CUES, type PoolCueSpec } from "./games/pool/game/poolCues";
import { AccountView } from "./miniapp/AccountView";
import { ActionSheet } from "./miniapp/ActionSheet";
import { BottomNav } from "./miniapp/BottomNav";
import { BuyCoinsModal } from "./miniapp/BuyCoinsModal";
import { GameFlow } from "./miniapp/GameFlow";
import { GiftsModal } from "./miniapp/GiftsModal";
import type { SurrenderStage } from "./miniapp/GameRewardContext";
import { MINI_GAMES, type MiniGameId } from "./miniapp/gamesRegistry";
import { HomeView } from "./miniapp/HomeView";
import { BRAND_NAME, LANGUAGE_OPTIONS, TRANSLATIONS } from "./miniapp/i18n";
import { MyItemsModal, type PoolProfileState } from "./miniapp/MyItemsModal";
import {
  DEFAULT_CARD_ID,
  MATCH_WIN_COINS,
  SHOP_CARDS,
  SHOP_DISCS,
  SHOP_FRAMES,
  loadShopState,
  saveShopState,
  type ShopCardItem,
  type ShopDiscItem,
  type ShopFrameItem,
  type ShopState,
} from "./miniapp/shopCatalog";
import { ShopView } from "./miniapp/ShopView";
import { TasksView } from "./miniapp/TasksView";
import { TopView } from "./miniapp/TopView";
import type {
  ChatPrivacy,
  LangCode,
  LeaderboardEntry,
  LeaderboardResponse,
  MiniAppBootstrap,
  ProfileState,
  SheetKey,
  TabId,
  TelegramUserInfo,
  WalletState,
} from "./miniapp/types";

const POOL_STORAGE_KEY = "loki_pool_profile_v2";
const CUSTOM_AVATAR_KEY = "loki_custom_avatar_v1";
const CUSTOM_BANNER_KEY = "loki_custom_banner_v1";
const WIN_POINTS_STORAGE_KEY = "loki_win_points_v1";
const LB_RESET_AT_KEY = "loki_lb_reset_at";
const DEFAULT_BOT_USERNAME = "Lokigamessbot";

function loadLocalWinPoints(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(WIN_POINTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) out[k] = Math.floor(n);
    }
    return out;
  } catch {
    return {};
  }
}

function saveLocalWinPoints(wins: Record<string, number>) {
  try {
    window.localStorage.setItem(WIN_POINTS_STORAGE_KEY, JSON.stringify(wins));
  } catch {}
}

const ALL_FRAME_IDS = SHOP_FRAMES.map((f) => f.id);
const ALL_DISC_IDS = SHOP_DISCS.map((d) => d.id);
const ALL_CARD_IDS = SHOP_CARDS.map((c) => c.id);
const ALL_CUE_IDS = POOL_CUES.map((c) => c.id);

function loadPoolProfile(): PoolProfileState {
  try {
    const raw = window.localStorage.getItem(POOL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        cueId: typeof parsed.cueId === "string" ? parsed.cueId : "basic",
        themeId: typeof parsed.themeId === "string" ? parsed.themeId : "classic_blue",
      };
    }
  } catch {}
  return {
    cueId: "basic",
    themeId: "classic_blue",
  };
}

function readInitialTheme(): boolean {
  try {
    const saved = window.localStorage.getItem("loki_theme");
    if (saved === "light") return false;
    if (saved === "dark") return true;
  } catch {}
  return true;
}

function readInitialLang(): LangCode {
  try {
    const saved = window.localStorage.getItem("loki_lang") as LangCode | null;
    if (saved && saved in TRANSLATIONS) return saved;
  } catch {}
  return "ar";
}

function readInitialPrivacy(): ChatPrivacy {
  try {
    const saved = window.localStorage.getItem("loki_chat_privacy");
    if (saved === "none") return "none";
  } catch {}
  return "everyone";
}

function readStoredString(key: string): string | null {
  try {
    const val = window.localStorage.getItem(key);
    return val && val.length > 0 ? val : null;
  } catch {
    return null;
  }
}

function parseStartParam(
  startParam?: string | null
): { gameId: MiniGameId; roomId: string | null } | null {
  if (!startParam || typeof startParam !== "string") return null;
  const trimmed = startParam.trim();
  // Supports "m_<gameId>_<roomId>" from inline challenge cards
  const roomMatch = trimmed.match(/^m_([a-z0-9]+)_([a-f0-9]{6,32})$/i);
  if (roomMatch) {
    const candidate = roomMatch[1].toLowerCase();
    const found = MINI_GAMES.find((g) => g.id === candidate);
    if (found) {
      return { gameId: found.id, roomId: roomMatch[2].toLowerCase() };
    }
  }
  // Supports "<gameId>_challenge" fallback links
  const challengeMatch = trimmed.match(/^([a-z0-9]+)_challenge$/i);
  if (challengeMatch) {
    const candidate = challengeMatch[1].toLowerCase();
    const found = MINI_GAMES.find((g) => g.id === candidate);
    if (found) {
      return { gameId: found.id, roomId: null };
    }
  }
  return null;
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(readInitialTheme);
  const [lang, setLang] = useState<LangCode>(readInitialLang);
  const [activeTab, setActiveTab] = useState<TabId>("home");
  const [chatPrivacy, setChatPrivacy] = useState<ChatPrivacy>(readInitialPrivacy);
  const [sheet, setSheet] = useState<SheetKey>(null);
  const [activeGameId, setActiveGameId] = useState<MiniGameId | null>(null);
  const [launchRoomId, setLaunchRoomId] = useState<string | null>(null);
  const [matchOpponentName, setMatchOpponentName] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [tgUser, setTgUser] = useState<TelegramUserInfo | null>(null);
  const [customAvatar, setCustomAvatar] = useState<string | null>(() => readStoredString(CUSTOM_AVATAR_KEY));
  const [customBanner, setCustomBanner] = useState<string | null>(() => readStoredString(CUSTOM_BANNER_KEY));
  const [shopState, setShopState] = useState<ShopState>(loadShopState);
  const [poolProfile, setPoolProfile] = useState<PoolProfileState>(loadPoolProfile);
  const [buyCoinsOpen, setBuyCoinsOpen] = useState(false);
  const [localWins, setLocalWins] = useState<Record<string, number>>(loadLocalWinPoints);
  const [topGameFilter, setTopGameFilter] = useState<"all" | MiniGameId>("all");
  const [topLeaderboard, setTopLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [topMe, setTopMe] = useState<{ points: number; rank: number | null } | null>(null);
  const [topLoading, setTopLoading] = useState(false);
  const [serverProfile, setServerProfile] = useState<ProfileState | null>(null);
  const [bootstrap, setBootstrap] = useState<MiniAppBootstrap>({
    ok: true,
    botUsername: DEFAULT_BOT_USERNAME,
    botFirstName: null,
    botPhotoUrl: null,
    databaseConnected: false,
    leaderboard: [],
    me: null,
    wallet: null,
    profile: null,
  });

  const t = TRANSLATIONS[lang];
  const langMeta = LANGUAGE_OPTIONS.find((item) => item.code === lang) || LANGUAGE_OPTIONS[0];
  const isRtl = langMeta.dir === "rtl";

  const applyServerWallet = useCallback((wallet: WalletState) => {
    const ownedCards = Array.from(new Set([DEFAULT_CARD_ID, ...(wallet.ownedCards || [])]));
    const equippedCardId =
      wallet.equippedCardId && ownedCards.includes(wallet.equippedCardId)
        ? wallet.equippedCardId
        : DEFAULT_CARD_ID;
    const ownedCues = Array.from(new Set(["basic", ...(wallet.ownedCues || [])]));
    const equippedCueId = ownedCues.includes(wallet.equippedCueId)
      ? wallet.equippedCueId
      : "basic";
    setShopState({
      coins: wallet.coins,
      isInfinite: Boolean(wallet.isInfinite),
      mediaUnlocked: Boolean(wallet.mediaUnlocked || wallet.isInfinite),
      ownedFrames: wallet.ownedFrames || [],
      equippedFrameId: wallet.equippedFrameId ?? null,
      ownedDiscs: wallet.ownedDiscs || [],
      equippedDiscId: wallet.equippedDiscId ?? null,
      ownedCards,
      equippedCardId,
      ownedCues,
      equippedCueId,
    });
    setPoolProfile({
      cueId: equippedCueId,
      themeId: wallet.equippedThemeId || "classic_blue",
    });
  }, []);

  const applyServerProfile = useCallback((profile: ProfileState, hydratePrefs = false) => {
    setServerProfile(profile);
    if (!hydratePrefs) return;
    if (profile.lang && profile.lang in TRANSLATIONS) setLang(profile.lang);
    if (profile.theme === "dark" || profile.theme === "light") setIsDark(profile.theme === "dark");
    if (profile.chatPrivacy === "everyone" || profile.chatPrivacy === "none") {
      setChatPrivacy(profile.chatPrivacy);
    } else {
      setChatPrivacy("everyone");
    }
    if (profile.customAvatar) setCustomAvatar(profile.customAvatar);
    if (profile.customBanner) setCustomBanner(profile.customBanner);
  }, []);

  // Persist shop state & pool profile to localStorage
  useEffect(() => {
    saveShopState(shopState);
  }, [shopState]);

  useEffect(() => {
    try {
      window.localStorage.setItem(POOL_STORAGE_KEY, JSON.stringify(poolProfile));
    } catch {}
  }, [poolProfile]);

  useEffect(() => {
    saveLocalWinPoints(localWins);
  }, [localWins]);

  // Sync theme with <html> .dark class and Telegram WebApp header (purple theme)
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", isDark);
    try {
      window.localStorage.setItem("loki_theme", isDark ? "dark" : "light");
    } catch {}
    const tg = window.Telegram?.WebApp;
    if (tg?.isVersionAtLeast?.("6.1")) {
      tg.setHeaderColor?.(isDark ? "#0d091c" : "#f4f1fb");
      tg.setBackgroundColor?.(isDark ? "#0d091c" : "#f4f1fb");
    }
  }, [isDark]);

  // Sync language & direction (RTL / LTR)
  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = langMeta.dir;
    try {
      window.localStorage.setItem("loki_lang", lang);
    } catch {}
  }, [lang, langMeta.dir]);

  // Init Telegram WebApp, VIP instant unlock, deep-link game launch, and fetch live bootstrap payload
  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    tg?.ready?.();
    tg?.expand?.();
    // Keep Telegram swipe-down gestures from dismissing the Mini App.
    if (tg?.isVersionAtLeast?.("7.7")) {
      tg.disableVerticalSwipes?.();
    }
    const user = tg?.initDataUnsafe?.user;
    if (user) {
      setTgUser(user);
    }

    const urlStartApp = new URLSearchParams(window.location.search).get("startapp");
    const parsedLaunch = parseStartParam(tg?.initDataUnsafe?.start_param || urlStartApp);
    if (parsedLaunch) {
      setActiveGameId(parsedLaunch.gameId);
      if (parsedLaunch.roomId) {
        setLaunchRoomId(parsedLaunch.roomId);
        fetch("/api/miniapp/match-room", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ roomId: parsedLaunch.roomId }),
        })
          .then((res) => (res.ok ? res.json() : null))
          .then(
            (
              data: {
                ok?: boolean;
                room?: {
                  creatorId: number;
                  creatorName: string;
                  opponentId: number | null;
                  opponentName: string | null;
                };
              } | null
            ) => {
              const room = data?.ok ? data.room : null;
              if (!room) return;
              const myId = Number(user?.id || 0);
              if (myId && room.creatorId === myId && room.opponentName) {
                setMatchOpponentName(room.opponentName);
              } else if (myId && room.opponentId === myId && room.creatorName) {
                setMatchOpponentName(room.creatorName);
              } else {
                setMatchOpponentName(room.opponentName || room.creatorName || null);
              }
            }
          )
          .catch(() => {});
      }
    }

    const loadData = async () => {
      try {
        const res = await fetch("/api/miniapp/data", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ initData: tg?.initData || "" }),
        });
        if (res.ok) {
          const data = (await res.json()) as MiniAppBootstrap;
          if (data?.ok) {
            if (data.leaderboardResetAt) {
              try {
                const seen = window.localStorage.getItem(LB_RESET_AT_KEY);
                if (seen !== data.leaderboardResetAt) {
                  window.localStorage.setItem(LB_RESET_AT_KEY, data.leaderboardResetAt);
                  window.localStorage.removeItem(WIN_POINTS_STORAGE_KEY);
                  setLocalWins({});
                }
              } catch {}
            }
            setBootstrap({
              ...data,
              botUsername: data.botUsername || DEFAULT_BOT_USERNAME,
            });
            setTopLeaderboard(data.leaderboard || []);
            if (data.me) {
              setTopMe({ points: data.me.points, rank: data.me.rank });
            }
            if (data.wallet) {
              applyServerWallet(data.wallet);
            }
            if (data.profile) {
              applyServerProfile(data.profile, true);
            }
          }
        }
      } catch {
        // Keep defaults gracefully if server is momentarily unreachable.
      }
    };

    loadData();
  }, [applyServerWallet, applyServerProfile]);

  const fetchLeaderboard = useCallback(async (gameId: "all" | MiniGameId) => {
    setTopLoading(true);
    try {
      const res = await fetch("/api/miniapp/leaderboard", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          initData: window.Telegram?.WebApp?.initData || "",
          gameId,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as LeaderboardResponse;
        if (data?.ok) {
          if (data.leaderboardResetAt) {
            try {
              const seen = window.localStorage.getItem(LB_RESET_AT_KEY);
              if (seen !== data.leaderboardResetAt) {
                window.localStorage.setItem(LB_RESET_AT_KEY, data.leaderboardResetAt);
                window.localStorage.removeItem(WIN_POINTS_STORAGE_KEY);
                setLocalWins({});
              }
            } catch {}
          }
          setTopLeaderboard(data.leaderboard || []);
          setTopMe(data.me ?? null);
          if (gameId === "all") {
            setBootstrap((prev) => ({
              ...prev,
              databaseConnected: data.databaseConnected,
              leaderboard: data.leaderboard || [],
              me: prev.me
                ? {
                    ...prev.me,
                    points: data.me?.points ?? prev.me.points,
                    rank: data.me?.rank ?? prev.me.rank,
                  }
                : data.me
                  ? { points: data.me.points, balance: 0, rank: data.me.rank }
                  : null,
            }));
          }
        }
      }
    } catch {
      // Fall back to local win counts when offline or unreachable.
    } finally {
      setTopLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "top") {
      void fetchLeaderboard(topGameFilter);
    }
  }, [activeTab, topGameFilter, fetchLeaderboard]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const canSyncDb = () => Boolean(window.Telegram?.WebApp?.initData);

  const syncProfileServer = async (patch: {
    lang?: LangCode;
    theme?: "dark" | "light";
    chatPrivacy?: ChatPrivacy;
    customAvatar?: string | null;
    customBanner?: string | null;
  }) => {
    if (!canSyncDb()) return;
    try {
      const res = await fetch("/api/miniapp/profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          initData: window.Telegram?.WebApp?.initData || "",
          ...patch,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean; profile?: ProfileState };
        if (data?.ok && data.profile) applyServerProfile(data.profile, false);
      } else {
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
          requiresMediaUnlock?: boolean;
        } | null;
        if (data?.requiresMediaUnlock && patch.customBanner) {
          const fallbackBanner = serverProfile?.customBanner ?? null;
          setCustomBanner(fallbackBanner);
          try {
            if (fallbackBanner) window.localStorage.setItem(CUSTOM_BANNER_KEY, fallbackBanner);
            else window.localStorage.removeItem(CUSTOM_BANNER_KEY);
          } catch {}
        }
        if (data?.error) showToast(data.error);
      }
    } catch {}
  };

  const syncPurchaseServer = async (kind: "frame" | "disc" | "card" | "cue", itemId: string) => {
    if (!canSyncDb()) return;
    try {
      const res = await fetch("/api/miniapp/purchase", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          initData: window.Telegram?.WebApp?.initData || "",
          kind,
          itemId,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean; wallet?: WalletState };
        if (data?.ok && data.wallet) applyServerWallet(data.wallet);
      } else {
        // Re-sync wallet from server if purchase was rejected
        const data = (await res.json().catch(() => null)) as { wallet?: WalletState } | null;
        if (data?.wallet) applyServerWallet(data.wallet);
      }
    } catch {}
  };

  const syncEquipServer = async (kind: "frame" | "disc" | "card" | "cue" | "theme", itemId: string | null) => {
    if (!canSyncDb()) return;
    try {
      const res = await fetch("/api/miniapp/equip", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          initData: window.Telegram?.WebApp?.initData || "",
          kind,
          itemId,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean; wallet?: WalletState };
        if (data?.ok && data.wallet) applyServerWallet(data.wallet);
      }
    } catch {}
  };

  const handleToggleTheme = () => {
    const tg = window.Telegram?.WebApp;
    if (tg?.isVersionAtLeast?.("6.1")) tg.HapticFeedback?.impactOccurred?.("light");
    setIsDark((prev) => {
      const next = !prev;
      void syncProfileServer({ theme: next ? "dark" : "light" });
      return next;
    });
  };

  const handleChangeLang = (nextLang: LangCode) => {
    setLang(nextLang);
    void syncProfileServer({ lang: nextLang });
  };

  const handleSelectTab = (tab: TabId) => {
    const tg = window.Telegram?.WebApp;
    if (tg?.isVersionAtLeast?.("6.1")) tg.HapticFeedback?.selectionChanged?.();
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const handleCyclePrivacy = () => {
    const next: ChatPrivacy = chatPrivacy === "everyone" ? "none" : "everyone";
    setChatPrivacy(next);
    try {
      window.localStorage.setItem("loki_chat_privacy", next);
    } catch {}
    void syncProfileServer({ chatPrivacy: next });
    showToast(next === "none" ? "تم إغلاق الدردشة في الألعاب" : "تم تفعيل الدردشة للجميع");
  };

  const handleUnlockMedia = async (): Promise<boolean> => {
    const initData = window.Telegram?.WebApp?.initData || "";
    if (!initData) {
      showToast("يرجى فتح التطبيق من داخل تيليجرام لتفعيل الميزة.");
      return false;
    }
    try {
      const res = await fetch("/api/miniapp/media-unlock", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ initData }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        wallet?: WalletState;
      } | null;
      if (!res.ok || !data?.ok) {
        showToast(data?.error || "تعذّر تفعيل ميزة الفيديو والصور المتحركة.");
        return false;
      }
      if (data.wallet) applyServerWallet(data.wallet);
      showToast("تم تفعيل الحزمة مدى الحياة! يمكنك الآن إضافة وتغيير الخلفيات والفيديو مجاناً بأي وقت.");
      return true;
    } catch {
      showToast("تعذّر الاتصال بالسيرفر حالياً.");
      return false;
    }
  };

  const handleAddBotToGroup = () => {
    const tgApp = window.Telegram?.WebApp;
    if (tgApp?.isVersionAtLeast?.("6.1")) tgApp.HapticFeedback?.impactOccurred?.("medium");
    const targetBot = bootstrap.botUsername || DEFAULT_BOT_USERNAME;
    const url = `https://t.me/${targetBot}?startgroup=true`;
    if (tgApp?.openTelegramLink) {
      tgApp.openTelegramLink(url);
    } else {
      window.location.href = url;
    }
  };

  const handleOpenDeveloper = () => {
    const tgApp = window.Telegram?.WebApp;
    if (tgApp?.isVersionAtLeast?.("6.1")) tgApp.HapticFeedback?.impactOccurred?.("light");
    const url = "https://t.me/nawaf_sama";
    if (tgApp?.openTelegramLink) {
      tgApp.openTelegramLink(url);
    } else {
      window.location.href = url;
    }
  };

  const isInfinite = Boolean(shopState.isInfinite);

  const handleBuyFrame = (frame: ShopFrameItem): boolean => {
    if (shopState.ownedFrames.includes(frame.id)) return true;
    if (!isInfinite && shopState.coins < frame.price) return false;
    setShopState((prev) => ({
      ...prev,
      coins: isInfinite ? prev.coins : prev.coins - frame.price,
      ownedFrames: prev.ownedFrames.includes(frame.id)
        ? prev.ownedFrames
        : [...prev.ownedFrames, frame.id],
      equippedFrameId: frame.id,
    }));
    void syncPurchaseServer("frame", frame.id);
    return true;
  };

  const handleEquipFrame = (frameId: string | null) => {
    setShopState((prev) => ({ ...prev, equippedFrameId: frameId }));
    void syncEquipServer("frame", frameId);
  };

  const handleBuyDisc = (disc: ShopDiscItem): boolean => {
    if (shopState.ownedDiscs.includes(disc.id)) return true;
    if (!isInfinite && shopState.coins < disc.price) return false;
    setShopState((prev) => ({
      ...prev,
      coins: isInfinite ? prev.coins : prev.coins - disc.price,
      ownedDiscs: prev.ownedDiscs.includes(disc.id)
        ? prev.ownedDiscs
        : [...prev.ownedDiscs, disc.id],
      equippedDiscId: disc.id,
    }));
    void syncPurchaseServer("disc", disc.id);
    return true;
  };

  const handleEquipDisc = (discId: string | null) => {
    setShopState((prev) => ({ ...prev, equippedDiscId: discId }));
    void syncEquipServer("disc", discId);
  };

  const handleBuyCard = (card: ShopCardItem): boolean => {
    if (card.id === DEFAULT_CARD_ID || shopState.ownedCards.includes(card.id)) return true;
    if (!isInfinite && shopState.coins < card.price) return false;
    setShopState((prev) => ({
      ...prev,
      coins: isInfinite ? prev.coins : prev.coins - card.price,
      ownedCards: prev.ownedCards.includes(card.id)
        ? prev.ownedCards
        : [...prev.ownedCards, card.id],
      equippedCardId: card.id,
    }));
    void syncPurchaseServer("card", card.id);
    return true;
  };

  const handleEquipCard = (cardId: string) => {
    const safeCardId =
      cardId === DEFAULT_CARD_ID || isInfinite || shopState.ownedCards.includes(cardId)
        ? cardId
        : DEFAULT_CARD_ID;
    setShopState((prev) => ({ ...prev, equippedCardId: safeCardId }));
    void syncEquipServer("card", safeCardId);
  };

  const handleBuyCue = (cue: PoolCueSpec): boolean => {
    if (cue.id === "basic" || shopState.ownedCues.includes(cue.id)) return true;
    if (!isInfinite && shopState.coins < cue.price) return false;
    setShopState((prev) => ({
      ...prev,
      coins: isInfinite ? prev.coins : prev.coins - cue.price,
      ownedCues: prev.ownedCues.includes(cue.id)
        ? prev.ownedCues
        : [...prev.ownedCues, cue.id],
      equippedCueId: cue.id,
    }));
    setPoolProfile((prev) => ({ ...prev, cueId: cue.id }));
    void syncPurchaseServer("cue", cue.id);
    return true;
  };

  const handleEquipCue = (cueId: string) => {
    const safeCueId =
      cueId === "basic" || isInfinite || shopState.ownedCues.includes(cueId)
        ? cueId
        : "basic";
    setShopState((prev) => ({ ...prev, equippedCueId: safeCueId }));
    setPoolProfile((prev) => ({ ...prev, cueId: safeCueId }));
    void syncEquipServer("cue", safeCueId);
  };

  const handleEquipPoolItems = (next: Partial<PoolProfileState>) => {
    if (typeof next.cueId === "string") {
      handleEquipCue(next.cueId);
    }
    if (typeof next.themeId === "string") {
      setPoolProfile((prev) => ({ ...prev, themeId: next.themeId! }));
      void syncEquipServer("theme", next.themeId);
    }
  };

  const handleAddCoins = (amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    setShopState((prev) => ({ ...prev, coins: prev.coins + Math.round(amount) }));
  };

  const handleAwardMatchResult = (
    outcome: "win" | "loss" | "draw",
    surrenderStage: SurrenderStage = "none",
    gameId?: MiniGameId
  ): number => {
    const qualifiesForWin =
      outcome === "win" && surrenderStage !== "early" && surrenderStage !== "mid";
    if (qualifiesForWin) {
      setShopState((prev) => ({
        ...prev,
        coins: prev.isInfinite ? prev.coins : prev.coins + MATCH_WIN_COINS,
      }));
      if (gameId) {
        setLocalWins((prev) => ({
          ...prev,
          [gameId]: (prev[gameId] || 0) + 1,
        }));
      }
    }
    if (canSyncDb()) {
      fetch("/api/miniapp/match-reward", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          initData: window.Telegram?.WebApp?.initData || "",
          outcome,
          surrenderStage,
          gameId: gameId || null,
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { ok?: boolean; wallet?: WalletState; profile?: ProfileState } | null) => {
          if (data?.ok && data.wallet) applyServerWallet(data.wallet);
          if (data?.ok && data.profile) applyServerProfile(data.profile, false);
          if (qualifiesForWin) void fetchLeaderboard(topGameFilter);
        })
        .catch(() => {});
    }
    return qualifiesForWin ? MATCH_WIN_COINS : 0;
  };

  const handleChangeCustomAvatar = (dataUrl: string | null) => {
    setCustomAvatar(dataUrl);
    try {
      if (dataUrl) window.localStorage.setItem(CUSTOM_AVATAR_KEY, dataUrl);
      else window.localStorage.removeItem(CUSTOM_AVATAR_KEY);
    } catch {
      showToast("تم التحديث لهذه الجلسة، لكن المساحة ممتلئة لحفظ الصورة دائماً");
    }
    void syncProfileServer({ customAvatar: dataUrl });
  };

  const handleChangeCustomBanner = (dataUrl: string | null) => {
    setCustomBanner(dataUrl);
    try {
      if (dataUrl) window.localStorage.setItem(CUSTOM_BANNER_KEY, dataUrl);
      else window.localStorage.removeItem(CUSTOM_BANNER_KEY);
    } catch {
      showToast("تم التحديث لهذه الجلسة، لكن المساحة ممتلئة لحفظ الخلفية دائماً");
    }
    void syncProfileServer({ customBanner: dataUrl });
  };

  const effectiveUser: TelegramUserInfo | null = customAvatar
    ? { ...(tgUser || {}), photo_url: customAvatar }
    : tgUser;

  const effectiveOwnedCards = isInfinite
    ? ALL_CARD_IDS
    : Array.from(new Set([DEFAULT_CARD_ID, ...(shopState.ownedCards || [])]));
  const effectiveOwnedCues = isInfinite
    ? ALL_CUE_IDS
    : Array.from(new Set(["basic", ...(shopState.ownedCues || [])]));
  const effectiveShopState: ShopState = isInfinite
    ? {
        ...shopState,
        isInfinite: true,
        ownedFrames: ALL_FRAME_IDS,
        ownedDiscs: ALL_DISC_IDS,
        ownedCards: ALL_CARD_IDS,
        ownedCues: ALL_CUE_IDS,
      }
    : { ...shopState, ownedCards: effectiveOwnedCards, ownedCues: effectiveOwnedCues };

  const localTotalWins = Object.values(localWins).reduce((sum, n) => sum + (n || 0), 0);
  const localSelectedWins =
    topGameFilter === "all" ? localTotalWins : localWins[topGameFilter] || 0;
  const myPoints =
    bootstrap.databaseConnected && bootstrap.me
      ? bootstrap.me.points
      : localTotalWins;
  const myBalance = effectiveShopState.coins;
  const myRank =
    bootstrap.databaseConnected && bootstrap.me?.rank
      ? bootstrap.me.rank
      : myPoints > 0
        ? 1
        : null;
  const botDisplayName = bootstrap.botFirstName || BRAND_NAME;
  const displayName =
    [effectiveUser?.first_name, effectiveUser?.last_name].filter(Boolean).join(" ").trim() ||
    (effectiveUser?.username ? `@${effectiveUser.username}` : t.guestName);
  const resolvedTopLeaderboard: LeaderboardEntry[] =
    topLeaderboard.length > 0
      ? topLeaderboard
      : localSelectedWins > 0
        ? [
            {
              userId: String(effectiveUser?.id || "local-me"),
              name: displayName,
              username: effectiveUser?.username || null,
              points: localSelectedWins,
              rank: 1,
            },
          ]
        : [];
  const resolvedTopMyPoints =
    bootstrap.databaseConnected && topMe ? topMe.points : localSelectedWins;
  const resolvedTopMyRank =
    bootstrap.databaseConnected && topMe?.rank
      ? topMe.rank
      : resolvedTopMyPoints > 0
        ? 1
        : null;
  const ownedItemsCount =
    effectiveShopState.ownedFrames.length +
    effectiveShopState.ownedDiscs.length +
    effectiveOwnedCards.filter((id) => id !== DEFAULT_CARD_ID).length +
    effectiveOwnedCues.filter((id) => id !== "basic").length;
  const activeGame = activeGameId ? MINI_GAMES.find((g) => g.id === activeGameId) || null : null;

  return (
    <div
      dir={langMeta.dir}
      className="loki-purple-bg min-h-screen text-slate-900 transition-colors duration-200 dark:text-slate-100"
    >
      <main className="mx-auto min-h-screen w-full max-w-xl px-4">
        {activeGame ? (
          <GameFlow
            key={activeGame.id}
            game={activeGame}
            t={t}
            lang={lang}
            isRtl={isRtl}
            onChangeLang={handleChangeLang}
            user={effectiveUser}
            botUsername={bootstrap.botUsername || DEFAULT_BOT_USERNAME}
            botName={botDisplayName}
            botPhotoUrl={bootstrap.botPhotoUrl}
            equippedFrameId={effectiveShopState.equippedFrameId}
            equippedDiscId={effectiveShopState.equippedDiscId}
            equippedCardId={effectiveShopState.equippedCardId || DEFAULT_CARD_ID}
            customBanner={customBanner}
            chatPrivacy={chatPrivacy}
            poolProfile={poolProfile}
            ownedCueIds={effectiveOwnedCues}
            onEquipPoolItems={handleEquipPoolItems}
            onAwardMatchResult={handleAwardMatchResult}
            autoStartRoomId={launchRoomId}
            matchOpponentName={matchOpponentName}
            onClearAutoStart={() => {
              setLaunchRoomId(null);
              setMatchOpponentName(null);
            }}
            onExitToHome={() => {
              setActiveGameId(null);
              setLaunchRoomId(null);
              setMatchOpponentName(null);
            }}
            onToast={showToast}
          />
        ) : (
          <>
            {activeTab === "home" && (
              <HomeView
                t={t}
                lang={lang}
                isRtl={isRtl}
                isDark={isDark}
                onToggleTheme={handleToggleTheme}
                user={effectiveUser}
                equippedFrameId={effectiveShopState.equippedFrameId}
                customBanner={customBanner}
                isInfinite={isInfinite}
                stats={{
                  rank: myRank,
                  points: myPoints,
                  balance: myBalance,
                }}
                onAddBot={handleAddBotToGroup}
                onOpenDeveloper={handleOpenDeveloper}
                onOpenSheet={setSheet}
                onOpenGame={(gameId) => {
                  setLaunchRoomId(null);
                  setMatchOpponentName(null);
                  setActiveGameId(gameId);
                }}
              />
            )}

            {activeTab === "top" && (
              <TopView
                t={t}
                lang={lang}
                selectedGameId={topGameFilter}
                onSelectGame={(gameId) => setTopGameFilter(gameId)}
                myRank={resolvedTopMyRank}
                myPoints={resolvedTopMyPoints}
                leaderboard={resolvedTopLeaderboard}
                loading={topLoading}
              />
            )}

            {activeTab === "account" && (
              <AccountView
                t={t}
                lang={lang}
                isRtl={isRtl}
                isDark={isDark}
                onToggleTheme={handleToggleTheme}
                onChangeLang={handleChangeLang}
                chatPrivacy={chatPrivacy}
                onCycleChatPrivacy={handleCyclePrivacy}
                user={effectiveUser}
                equippedFrameId={effectiveShopState.equippedFrameId}
                ownedItemsCount={ownedItemsCount}
                hasCustomAvatar={Boolean(customAvatar)}
                customBanner={customBanner}
                mediaUnlocked={Boolean(effectiveShopState.mediaUnlocked || isInfinite)}
                isInfinite={isInfinite}
                coins={effectiveShopState.coins}
                onUnlockMedia={handleUnlockMedia}
                onChangeCustomAvatar={handleChangeCustomAvatar}
                onChangeCustomBanner={handleChangeCustomBanner}
                onToast={showToast}
                stats={{
                  matches: serverProfile?.matches ?? localTotalWins,
                  winRate: serverProfile?.winRate ?? (localTotalWins > 0 ? 100 : 0),
                  rank: myRank,
                }}
                onOpenSheet={setSheet}
              />
            )}

            {activeTab === "tasks" && (
              <TasksView
                t={t}
                onWalletUpdated={applyServerWallet}
                onToast={showToast}
              />
            )}

            {activeTab === "shop" && (
              <ShopView
                t={t}
                user={effectiveUser}
                shopState={effectiveShopState}
                onBuyFrame={handleBuyFrame}
                onEquipFrame={handleEquipFrame}
                onBuyDisc={handleBuyDisc}
                onEquipDisc={handleEquipDisc}
                onBuyCard={handleBuyCard}
                onEquipCard={handleEquipCard}
                onBuyCue={handleBuyCue}
                onEquipCue={handleEquipCue}
                onOpenBuyCoins={() => setBuyCoinsOpen(true)}
                onUnlockMedia={handleUnlockMedia}
                onWalletUpdated={applyServerWallet}
                onToast={showToast}
              />
            )}
          </>
        )}
      </main>

      {!activeGame && (
        <BottomNav t={t} activeTab={activeTab} onSelectTab={handleSelectTab} />
      )}

      <ActionSheet
        sheet={sheet === "frames" || sheet === "gifts" ? null : sheet}
        t={t}
        onClose={() => setSheet(null)}
      />

      <GiftsModal
        open={sheet === "gifts"}
        user={effectiveUser}
        onClose={() => setSheet(null)}
      />

      <MyItemsModal
        open={sheet === "frames"}
        user={effectiveUser}
        playerName={displayName}
        shopState={effectiveShopState}
        poolProfile={poolProfile}
        onEquipFrame={handleEquipFrame}
        onEquipDisc={handleEquipDisc}
        onEquipCard={handleEquipCard}
        onChangePoolItems={handleEquipPoolItems}
        onClose={() => setSheet(null)}
        onToast={showToast}
      />

      <BuyCoinsModal
        open={buyCoinsOpen}
        currentCoins={effectiveShopState.coins}
        isInfinite={isInfinite}
        botUsername={bootstrap.botUsername || DEFAULT_BOT_USERNAME}
        onClose={() => setBuyCoinsOpen(false)}
        onCoinsAdded={handleAddCoins}
        onWalletUpdated={applyServerWallet}
        onToast={showToast}
      />

      {toast && (
        <div className="fixed bottom-24 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl border border-violet-300/40 bg-[#1c133b] px-4 py-3 text-center text-xs font-bold text-white shadow-xl dark:border-violet-400/35 dark:bg-white dark:text-[#120d26]">
          {toast}
        </div>
      )}
    </div>
  );
}

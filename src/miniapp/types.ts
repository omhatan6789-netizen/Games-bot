export type LangCode = "ar" | "en" | "ru" | "zh-hans" | "zh-hant" | "fa";
export type TabId = "shop" | "tasks" | "home" | "top" | "account";
export type ChatPrivacy = "everyone" | "none";

export interface TelegramUserInfo {
  id?: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
}

export interface LeaderboardEntry {
  userId: string;
  name: string;
  username: string | null;
  points: number;
  avatarUrl?: string | null;
  rank: number;
}

export interface WalletState {
  coins: number;
  isInfinite: boolean;
  mediaUnlocked?: boolean;
  ownedFrames: string[];
  equippedFrameId: string | null;
  ownedDiscs: string[];
  equippedDiscId: string | null;
  ownedCards?: string[];
  equippedCardId?: string;
  ownedCues: string[];
  equippedCueId: string;
  equippedThemeId: string;
}

export interface GiftEntry {
  id: string;
  senderId: string;
  senderName: string;
  senderUsername: string | null;
  kind: "frame" | "disc" | "card" | "cue" | "media";
  itemId: string;
  itemName: string;
  price: number;
  createdAt: string;
}

export interface TaskItem {
  id: string;
  kind: "channel" | "game" | "bot";
  title: string;
  target: string;
  targetUrl: string | null;
  rewardCoins: number;
  goalCount: number;
  progress: number;
  claimed: boolean;
  expiresAt: string;
}

export interface ProfileState {
  userId: string;
  matches: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  lang: LangCode;
  theme: "dark" | "light";
  chatPrivacy: ChatPrivacy;
  customAvatar: string | null;
  customBanner: string | null;
}

export interface MiniAppBootstrap {
  ok: boolean;
  botUsername: string | null;
  botFirstName: string | null;
  botPhotoUrl: string | null;
  databaseConnected: boolean;
  leaderboard: LeaderboardEntry[];
  leaderboardResetAt?: string | null;
  me: { points: number; balance: number; rank: number | null } | null;
  wallet?: WalletState | null;
  profile?: ProfileState | null;
}

export interface LeaderboardResponse {
  ok: boolean;
  gameId: string;
  databaseConnected: boolean;
  leaderboard: LeaderboardEntry[];
  leaderboardResetAt?: string | null;
  me: { points: number; rank: number | null } | null;
}

export type SheetKey =
  | null
  | "random"
  | "giveaways"
  | "frames"
  | "friends"
  | "groups"
  | "invites"
  | "gifts"
  | "top_filter";

export interface TelegramWebApp {
  initData?: string;
  initDataUnsafe?: {
    user?: TelegramUserInfo;
    start_param?: string;
  };
  ready?: () => void;
  expand?: () => void;
  disableVerticalSwipes?: () => void;
  isVersionAtLeast?: (version: string) => boolean;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  openTelegramLink?: (url: string) => void;
  openInvoice?: (url: string, callback?: (status: "paid" | "cancelled" | "failed" | "pending") => void) => void;
  switchInlineQuery?: (query: string, chooseChatTypes?: Array<"users" | "bots" | "groups" | "channels">) => void;
  onEvent?: (eventType: string, eventHandler: () => void) => void;
  offEvent?: (eventType: string, eventHandler: () => void) => void;
  HapticFeedback?: {
    impactOccurred?: (style: "light" | "medium" | "heavy") => void;
    notificationOccurred?: (type: "error" | "success" | "warning") => void;
    selectionChanged?: () => void;
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

import frameJadeDragon from "../assets/images/frame_jade_dragon_1798404999617.jpg";
import frameBunny from "../assets/images/frame_bunny_1798405025514.jpg";

import frameWhiteFireDragon from "../assets/images/frames_new/white_fire_dragon.png";
import frameShadowReaper from "../assets/images/frames_new/shadow_reaper.png";
import frameRoyalGoldWings from "../assets/images/frames_new/royal_gold_wings.png";
import frameCrimsonLaurel from "../assets/images/frames_new/crimson_laurel.png";
import frameCrystalWings from "../assets/images/frames_new/crystal_wings.png";
import frameIceCat from "../assets/images/frames_new/ice_cat.png";
import frameRubyRibbon from "../assets/images/frames_new/ruby_ribbon.png";
import frameKitsuneSakura from "../assets/images/frames_new/kitsune_sakura.png";

import discSaudiRiyal from "../assets/images/discs/saudi_riyal.jpg";
import discStrawHat from "../assets/images/discs/straw_hat.jpg";
import discPhoenix from "../assets/images/discs/phoenix.jpg";
import discSilverStriker from "../assets/images/discs/silver_striker.jpg";
import discDragon from "../assets/images/disc_dragon_1798404959789.jpg";
import discGem from "../assets/images/disc_gem_1798404959793.jpg";
import discCoin from "../assets/images/disc_coin_1798404960445.jpg";
import discPlanet from "../assets/images/disc_planet_1798404979228.jpg";
import discCandy from "../assets/images/disc_candy_1798404979254.jpg";
import discFlower from "../assets/images/disc_flower_1798404979805.jpg";

import cardCatDefault from "../assets/images/cards/card_cat_default.jpg";
import cardGoldPouch from "../assets/images/cards/card_gold_pouch.jpg";
import cardCrimsonClaws from "../assets/images/cards/card_crimson_claws.jpg";
import cardNavyScorpion from "../assets/images/cards/card_navy_scorpion.jpg";
import cardBloodLily from "../assets/images/cards/card_blood_lily.jpg";
import cardAceScarab from "../assets/images/cards/card_ace_scarab.jpg";
import cardLuffy from "../assets/images/cards/card_luffy.jpg";

export type ShopCategory = "all" | "frames" | "cards" | "connect4" | "pool";
export const DEFAULT_CARD_ID = "cat_default";

export const MEDIA_UNLOCK_PRICE = 70;

export const VIP_INFINITE_USER_IDS = new Set([
  "8453977662",
  "5435187515",
]);

export function isVipInfiniteUser(userId?: number | string | null): boolean {
  if (userId === null || userId === undefined) return false;
  return VIP_INFINITE_USER_IDS.has(String(userId));
}

export interface ShopFrameItem {
  id: string;
  name: string;
  price: number;
  image: string;
  bgClass: string;
  isNew?: boolean;
  /** True when the image is a true transparent PNG (rendered without screen blend) */
  transparent?: boolean;
  /** Fraction of outer box that the inner circular avatar occupies */
  avatarScale?: number;
  /** Horizontal center of inner opening as 0..1 fraction (default 0.5) */
  avatarOffsetX?: number;
  /** Vertical center of inner opening as 0..1 fraction (default 0.5) */
  avatarOffsetY?: number;
}

export interface ShopDiscItem {
  id: string;
  name: string;
  price: number;
  image: string;
  bgClass: string;
  isNew?: boolean;
}

export interface ShopCardItem {
  id: string;
  name: string;
  price: number;
  image: string;
  bgClass: string;
  isNew?: boolean;
  isDefault?: boolean;
}

export interface ShopState {
  coins: number;
  isInfinite?: boolean;
  mediaUnlocked?: boolean;
  ownedFrames: string[];
  equippedFrameId: string | null;
  ownedDiscs: string[];
  equippedDiscId: string | null;
  ownedCards: string[];
  equippedCardId: string;
  ownedCues: string[];
  equippedCueId: string;
}

export const SHOP_STORAGE_KEY = "loki_shop_state_v2";
export const MATCH_WIN_COINS = 8;
export const STARS_MIN_COINS = 50;
export const STARS_MAX_COINS = 800;
export const STARS_STEP_COINS = 25;
export const COINS_PER_STAR = 25; // 500 coins = 20 Stars

export function coinsToStars(coins: number): number {
  return coins === 50 ? 1 : Math.max(1, Math.round(coins / COINS_PER_STAR));
}

export const FREE_FRAMES_TRIAL = false;

const RAW_SHOP_FRAMES: ShopFrameItem[] = [
  {
    id: "white_fire_dragon",
    name: "تنين اللهب الأبيض",
    price: 2000,
    image: frameWhiteFireDragon,
    bgClass: "from-[#9b2c1a] via-[#5c1610] to-[#260908]",
    transparent: true,
    avatarScale: 0.6,
    avatarOffsetX: 0.498,
    avatarOffsetY: 0.5,
  },
  {
    id: "shadow_reaper",
    name: "أجنحة الظلال",
    price: 2000,
    image: frameShadowReaper,
    bgClass: "from-[#3b2f26] via-[#201916] to-[#0e0b0a]",
    transparent: true,
    avatarScale: 0.45,
    avatarOffsetX: 0.499,
    avatarOffsetY: 0.525,
  },
  {
    id: "royal_gold_wings",
    name: "التاج الملكي المجنّح",
    price: 1850,
    image: frameRoyalGoldWings,
    bgClass: "from-[#7a541d] via-[#452e10] to-[#201407]",
    transparent: true,
    avatarScale: 0.58,
    avatarOffsetX: 0.498,
    avatarOffsetY: 0.539,
  },
  {
    id: "crimson_laurel",
    name: "إكليل القرمزي",
    price: 1800,
    image: frameCrimsonLaurel,
    bgClass: "from-[#8f2424] via-[#4e1313] to-[#240808]",
    transparent: true,
    avatarScale: 0.57,
    avatarOffsetX: 0.5,
    avatarOffsetY: 0.476,
  },
  {
    id: "crystal_wings",
    name: "أجنحة الكريستال",
    price: 1700,
    image: frameCrystalWings,
    bgClass: "from-[#2f6fb3] via-[#1b3f6b] to-[#0e213b]",
    transparent: true,
    avatarScale: 0.55,
    avatarOffsetX: 0.5,
    avatarOffsetY: 0.467,
  },
  {
    id: "ice_cat",
    name: "قطة الجليد",
    price: 1650,
    image: frameIceCat,
    bgClass: "from-[#357ab8] via-[#1d466f] to-[#0e243d]",
    isNew: true,
    transparent: true,
    avatarScale: 0.74,
    avatarOffsetX: 0.498,
    avatarOffsetY: 0.484,
  },
  {
    id: "ruby_ribbon",
    name: "شريط الياقوت",
    price: 1550,
    image: frameRubyRibbon,
    bgClass: "from-[#8f2d4b] via-[#54182d] to-[#2a0c18]",
    transparent: true,
    avatarScale: 0.63,
    avatarOffsetX: 0.456,
    avatarOffsetY: 0.48,
  },
  {
    id: "kitsune_sakura",
    name: "قناع الساكورا",
    price: 1500,
    image: frameKitsuneSakura,
    bgClass: "from-[#6e4082] via-[#3d224f] to-[#1d1029]",
    transparent: true,
    avatarScale: 0.71,
    avatarOffsetX: 0.5,
    avatarOffsetY: 0.488,
  },
  {
    id: "jade_dragon",
    name: "التنين اليشم",
    price: 1000,
    image: frameJadeDragon,
    bgClass: "from-[#2d6c53] via-[#1b4636] to-[#0e261d]",
    avatarScale: 0.54,
  },
  {
    id: "bunny",
    name: "أرنب الربيع",
    price: 1000,
    image: frameBunny,
    bgClass: "from-[#5e7c6f] via-[#3a5248] to-[#1e2d27]",
    avatarScale: 0.61,
  },
];

export const SHOP_FRAMES: ShopFrameItem[] = RAW_SHOP_FRAMES.map((frame) =>
  FREE_FRAMES_TRIAL ? { ...frame, price: 0 } : frame
);

export const SHOP_DISCS: ShopDiscItem[] = [
  {
    id: "phoenix",
    name: "العنقاء الذهبية",
    price: 1600,
    image: discPhoenix,
    bgClass: "from-[#4a3620] via-[#2b2016] to-[#120e0b]",
  },
  {
    id: "saudi_riyal",
    name: "الريال السعودي",
    price: 1500,
    image: discSaudiRiyal,
    bgClass: "from-[#5c4c24] via-[#312914] to-[#161209]",
    isNew: true,
  },
  {
    id: "silver_striker",
    name: "المقاتل الفضي",
    price: 1500,
    image: discSilverStriker,
    bgClass: "from-[#591a20] via-[#320f13] to-[#160709]",
  },
  {
    id: "straw_hat",
    name: "قبعة القش",
    price: 1400,
    image: discStrawHat,
    bgClass: "from-[#5c1e1e] via-[#321210] to-[#170908]",
    isNew: true,
  },
  {
    id: "coin",
    name: "عملة بسيطة",
    price: 1000,
    image: discCoin,
    bgClass: "from-[#4c1c28] via-[#2f101a] to-[#190910]",
  },
  {
    id: "dragon",
    name: "تنين",
    price: 1250,
    image: discDragon,
    bgClass: "from-[#521c1c] via-[#311011] to-[#1a0909]",
  },
  {
    id: "gem",
    name: "جوهرة",
    price: 600,
    image: discGem,
    bgClass: "from-[#54172b] via-[#330e1c] to-[#1b0810]",
  },
  {
    id: "planet",
    name: "كوكب",
    price: 600,
    image: discPlanet,
    bgClass: "from-[#3d1c2e] via-[#25101f] to-[#140912]",
  },
  {
    id: "candy",
    name: "حلوى",
    price: 350,
    image: discCandy,
    bgClass: "from-[#3f1c3b] via-[#271026] to-[#150816]",
  },
  {
    id: "flower",
    name: "زهرة",
    price: 200,
    image: discFlower,
    bgClass: "from-[#461c2c] via-[#2b101d] to-[#170911]",
  },
];

export const SHOP_CARDS: ShopCardItem[] = [
  {
    id: "luffy_vintage",
    name: "لوفي",
    price: 1000,
    image: cardLuffy,
    bgClass: "from-[#6e3a20] via-[#3d1f11] to-[#1a0d07]",
    isNew: true,
  },
  {
    id: "ace_scarab",
    name: "آس الجعران",
    price: 800,
    image: cardAceScarab,
    bgClass: "from-[#4f4632] via-[#2c261b] to-[#120f0b]",
  },
  {
    id: "blood_lily",
    name: "الزنبقة القرمزية",
    price: 650,
    image: cardBloodLily,
    bgClass: "from-[#5c1616] via-[#300b0c] to-[#120405]",
  },
  {
    id: "navy_scorpion",
    name: "العقرب الذهبي",
    price: 500,
    image: cardNavyScorpion,
    bgClass: "from-[#273854] via-[#131e30] to-[#080d17]",
  },
  {
    id: "crimson_claws",
    name: "مخالب قرمزية",
    price: 350,
    image: cardCrimsonClaws,
    bgClass: "from-[#6e211c] via-[#40120f] to-[#1c0706]",
  },
  {
    id: "gold_pouch",
    name: "كيس الذهب",
    price: 200,
    image: cardGoldPouch,
    bgClass: "from-[#5e4628] via-[#382716] to-[#170f08]",
  },
  {
    id: "cat_default",
    name: "القط الذهبي",
    price: 0,
    image: cardCatDefault,
    bgClass: "from-[#5c3e26] via-[#3a2515] to-[#1a1009]",
    isDefault: true,
  },
];

export function getFrameById(id: string | null | undefined): ShopFrameItem | null {
  if (!id) return null;
  return SHOP_FRAMES.find((f) => f.id === id) || null;
}

export function getDiscById(id: string | null | undefined): ShopDiscItem | null {
  if (!id) return null;
  return SHOP_DISCS.find((d) => d.id === id) || null;
}

export function getCardById(id: string | null | undefined): ShopCardItem {
  const fallback =
    SHOP_CARDS.find((c) => c.id === DEFAULT_CARD_ID) || SHOP_CARDS[SHOP_CARDS.length - 1];
  if (!id) return fallback;
  return SHOP_CARDS.find((c) => c.id === id) || fallback;
}

export function loadShopState(): ShopState {
  try {
    const raw = window.localStorage.getItem(SHOP_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ShopState>;
      const validFrameIds = new Set(SHOP_FRAMES.map((f) => f.id));
      const validCardIds = new Set(SHOP_CARDS.map((c) => c.id));
      const ownedFrames = Array.isArray(parsed.ownedFrames)
        ? parsed.ownedFrames.filter((id) => validFrameIds.has(id))
        : [];
      const equippedFrameId =
        typeof parsed.equippedFrameId === "string" && validFrameIds.has(parsed.equippedFrameId)
          ? parsed.equippedFrameId
          : null;
      const ownedCardsRaw = Array.isArray(parsed.ownedCards)
        ? parsed.ownedCards.filter((id): id is string => typeof id === "string" && validCardIds.has(id))
        : [];
      const ownedCards = Array.from(new Set([DEFAULT_CARD_ID, ...ownedCardsRaw]));
      const equippedCardId =
        typeof parsed.equippedCardId === "string" && ownedCards.includes(parsed.equippedCardId)
          ? parsed.equippedCardId
          : DEFAULT_CARD_ID;
      const ownedCuesRaw = Array.isArray(parsed.ownedCues)
        ? parsed.ownedCues.filter((id): id is string => typeof id === "string" && id.length > 0)
        : [];
      const ownedCues = Array.from(new Set(["basic", ...ownedCuesRaw]));
      const equippedCueId =
        typeof parsed.equippedCueId === "string" && ownedCues.includes(parsed.equippedCueId)
          ? parsed.equippedCueId
          : "basic";
      return {
        coins: Number.isFinite(Number(parsed.coins)) ? Math.max(0, Number(parsed.coins)) : 0,
        mediaUnlocked: Boolean(parsed.mediaUnlocked),
        ownedFrames,
        equippedFrameId,
        ownedDiscs: Array.isArray(parsed.ownedDiscs) ? parsed.ownedDiscs : [],
        equippedDiscId:
          typeof parsed.equippedDiscId === "string" ? parsed.equippedDiscId : null,
        ownedCards,
        equippedCardId,
        ownedCues,
        equippedCueId,
      };
    }
  } catch {}
  return {
    coins: 0,
    mediaUnlocked: false,
    ownedFrames: [],
    equippedFrameId: null,
    ownedDiscs: [],
    equippedDiscId: null,
    ownedCards: [DEFAULT_CARD_ID],
    equippedCardId: DEFAULT_CARD_ID,
    ownedCues: ["basic"],
    equippedCueId: "basic",
  };
}

export function saveShopState(state: ShopState): void {
  try {
    window.localStorage.setItem(SHOP_STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

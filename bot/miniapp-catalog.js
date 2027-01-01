// Server-side authoritative catalog for Telegram Mini App shop purchases.
// Mirrors src/miniapp/shopCatalog.ts and src/games/pool/game/poolCues.ts.

export const DEFAULT_BOT_USERNAME = "Lokigamessbot";
export const MATCH_WIN_COINS = 8;
export const MEDIA_UNLOCK_PRICE = 70;
export const FREE_FRAMES_TRIAL = false;

export const PERMANENT_VIP_ID = "8453977662";

export const VIP_INFINITE_USER_IDS = new Set([
  PERMANENT_VIP_ID,
]);

export function setDynamicVipIds(ids) {
  VIP_INFINITE_USER_IDS.clear();
  VIP_INFINITE_USER_IDS.add(PERMANENT_VIP_ID);
  if (Array.isArray(ids)) {
    for (const id of ids) {
      const s = String(id || "").trim();
      if (/^\d{5,15}$/.test(s)) {
        VIP_INFINITE_USER_IDS.add(s);
      }
    }
  }
}

export const VALID_GAME_IDS = new Set([
  "pool",
  "chess",
  "darts",
  "chips",
  "snowball",
  "connect4",
  "dots",
  "wordguess",
  "numbersort",
  "memory",
  "find",
  "numberguess",
  "uno",
  "ultimatexo",
  "battleship",
  "stacktower",
]);

export function isValidMiniGameId(gameId) {
  if (typeof gameId !== "string") return false;
  return VALID_GAME_IDS.has(gameId.trim().toLowerCase());
}

export function isVipInfiniteUser(userId) {
  if (userId === null || userId === undefined) return false;
  return VIP_INFINITE_USER_IDS.has(String(userId));
}

const RAW_FRAME_PRICES = {
  white_fire_dragon: 2000,
  shadow_reaper: 2000,
  royal_gold_wings: 1850,
  crimson_laurel: 1800,
  crystal_wings: 1700,
  ice_cat: 1650,
  ruby_ribbon: 1550,
  kitsune_sakura: 1500,
  jade_dragon: 1000,
  bunny: 1000,
};

export const FRAME_PRICES = Object.fromEntries(
  Object.entries(RAW_FRAME_PRICES).map(([id, price]) => [
    id,
    FREE_FRAMES_TRIAL ? 0 : price,
  ])
);

export const DISC_PRICES = {
  phoenix: 1600,
  saudi_riyal: 1500,
  silver_striker: 1500,
  straw_hat: 1400,
  coin: 1000,
  dragon: 1250,
  gem: 600,
  planet: 600,
  candy: 350,
  flower: 200,
};

export const CARD_PRICES = {
  cat_default: 0,
  gold_pouch: 200,
  crimson_claws: 350,
  navy_scorpion: 500,
  blood_lily: 650,
  ace_scarab: 800,
  luffy_vintage: 1000,
};

export const CUE_PRICES = {
  basic: 0,
  // Classic cues (2000 - 2400)
  rainbow: 2000,
  flamboyant: 2050,
  enforcement: 2100,
  big_bucks: 2150,
  red_sparks: 2200,
  blue_flash: 2250,
  night_flowers: 2300,
  black_rose: 2350,
  gold_imperial: 2400,
  // Custom art cues (2500 - 3500)
  donut_rainbow: 2500,
  pastel_sticker_cue: 2550,
  pink_serpent: 2600,
  floating_shards: 2600,
  mecha_centipede: 2650,
  cash_bundles: 2650,
  obsidian_engraved: 2700,
  winter_birds_branch: 2700,
  coral_reef: 2750,
  ocean_wave_stick: 2750,
  swordfish: 2800,
  abyssal_angler: 2800,
  airliner_jet: 2850,
  skull_case_cue: 2850,
  bone_spine: 2900,
  golden_rose_scepter: 2900,
  ebony_gold_coil: 2950,
  spirit_mist_hand: 2950,
  aurora_borealis: 3000,
  star_moon_wand: 3000,
  rock_guitar: 3000,
  flaming_rose: 3050,
  thread_of_fate: 3050,
  fairy_wand: 3100,
  royal_jade_mace: 3100,
  crimson_spear: 3150,
  hellfire_branch: 3150,
  demonic_halberd: 3200,
  shadow_scythe: 3200,
  police_cuffs: 3200,
  great_shark: 3250,
  starry_ice_branch: 3250,
  snowflake_scepter: 3250,
  ice_queen_wave: 3300,
  snow_blossom: 3300,
  violet_trident: 3300,
  iron_spear: 3350,
  silver_rose_wand: 3350,
  blood_demon_blade: 3400,
  azure_runeblade: 3400,
  frost_fire_lance: 3450,
  horror_girl: 3450,
  cyber_katana: 3450,
  ink_dragon: 3500,
  imperial_gold_dragon: 3500,
};

export const VALID_THEME_IDS = new Set([
  "classic_blue",
  "classic_green",
  "royal_crimson",
  "midnight_blue",
]);

export const ALL_FRAME_IDS = Object.keys(FRAME_PRICES);
export const ALL_DISC_IDS = Object.keys(DISC_PRICES);
export const ALL_CARD_IDS = Object.keys(CARD_PRICES);
export const ALL_CUE_IDS = Object.keys(CUE_PRICES);

export const ITEM_LABELS_AR = {
  frame: {
    white_fire_dragon: "تنين اللهب الأبيض",
    shadow_reaper: "أجنحة الظلال",
    royal_gold_wings: "التاج الملكي المجنّح",
    crimson_laurel: "إكليل القرمزي",
    crystal_wings: "أجنحة الكريستال",
    ice_cat: "قطة الجليد",
    ruby_ribbon: "شريط الياقوت",
    kitsune_sakura: "قناع الساكورا",
    jade_dragon: "التنين اليشم",
    bunny: "أرنب الربيع",
  },
  disc: {
    phoenix: "العنقاء الذهبية",
    saudi_riyal: "الريال السعودي",
    silver_striker: "المقاتل الفضي",
    straw_hat: "قبعة القش",
    coin: "عملة بسيطة",
    dragon: "تنين",
    gem: "جوهرة",
    planet: "كوكب",
    candy: "حلوى",
    flower: "زهرة",
  },
  card: {
    cat_default: "القط الذهبي",
    gold_pouch: "كيس الذهب",
    crimson_claws: "مخالب قرمزية",
    navy_scorpion: "العقرب الذهبي",
    blood_lily: "الزنبقة القرمزية",
    ace_scarab: "آس الجعران",
    luffy_vintage: "لوفي",
  },
};

export const ITEM_KIND_LABELS_AR = {
  frame: "إطار أفاتار",
  disc: "قرص كونكت فور",
  card: "بطاقة تطابق",
  cue: "عصا بلياردو",
  media: "حزمة الخلفيات والفيديو",
};

export function getItemPrice(kind, itemId) {
  if (typeof itemId !== "string" || !itemId) return null;
  if (kind === "media" && itemId === "media_unlock") {
    return MEDIA_UNLOCK_PRICE;
  }
  if (kind === "frame" && Object.hasOwn(FRAME_PRICES, itemId)) {
    return FRAME_PRICES[itemId];
  }
  if (kind === "disc" && Object.hasOwn(DISC_PRICES, itemId)) {
    return DISC_PRICES[itemId];
  }
  if (kind === "card" && Object.hasOwn(CARD_PRICES, itemId)) {
    return CARD_PRICES[itemId];
  }
  if (kind === "cue" && Object.hasOwn(CUE_PRICES, itemId)) {
    return CUE_PRICES[itemId];
  }
  return null;
}

export function getItemLabel(kind, itemId, fallback = "") {
  if (typeof fallback === "string" && fallback.trim()) return fallback.trim().slice(0, 60);
  if (kind === "media") return "حزمة الخلفيات والفيديو والصور المتحركة";
  return ITEM_LABELS_AR[kind]?.[itemId] || itemId;
}

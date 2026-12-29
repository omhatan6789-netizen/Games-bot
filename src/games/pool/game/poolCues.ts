export interface PoolCueSpec {
  id: string;
  name: string;
  nameAr: string;
  price: number;
  baseColor: string;
  shaftColor: string;
  accentColor: string;
  isCustomArt?: boolean;
  pattern:
    | 'classic'
    | 'ink_dragon'
    | 'thread_of_fate'
    | 'fairy_wand'
    | 'cyber_katana'
    | 'flaming_rose'
    | 'rock_guitar'
    | 'rainbow'
    | 'money'
    | 'police'
    | 'flamboyant'
    | 'black_rose'
    | 'red_sparks'
    | 'blue_flash'
    | 'night_flowers'
    | 'gold_imperial'
    | 'custom_art';
}

export interface PoolFeltTheme {
  id: string;
  nameAr: string;
  feltLight: string;
  feltDark: string;
  railLight: string;
  railDark: string;
}

export const POOL_CUES: PoolCueSpec[] = [
  {
    id: 'basic',
    name: 'Basic',
    nameAr: 'العصا الكلاسيكية',
    price: 0,
    baseColor: '#090c12',
    shaftColor: '#f1f5f9',
    accentColor: '#10b981',
    pattern: 'classic',
  },
  {
    id: 'ink_dragon',
    name: 'Ink Dragon',
    nameAr: 'عصا التنين الأحمر',
    price: 3500,
    baseColor: '#18181b',
    shaftColor: '#dc2626',
    accentColor: '#f97316',
    isCustomArt: true,
    pattern: 'ink_dragon',
  },
  {
    id: 'imperial_gold_dragon',
    name: 'Imperial Gold Dragon',
    nameAr: 'التنين الذهبي الملكي',
    price: 3500,
    baseColor: '#7f1d1d',
    shaftColor: '#f59e0b',
    accentColor: '#fef08a',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'cyber_katana',
    name: 'Cyber Katana',
    nameAr: 'سيف الكاتانا الأسود',
    price: 3450,
    baseColor: '#111827',
    shaftColor: '#cbd5e1',
    accentColor: '#f8fafc',
    isCustomArt: true,
    pattern: 'cyber_katana',
  },
  {
    id: 'horror_girl',
    name: 'Noir Blade',
    nameAr: 'النصل الداكن',
    price: 3450,
    baseColor: '#09090b',
    shaftColor: '#27272a',
    accentColor: '#e2e8f0',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'frost_fire_lance',
    name: 'Frost & Fire Lance',
    nameAr: 'رمح الجليد والنار',
    price: 3450,
    baseColor: '#0284c7',
    shaftColor: '#f97316',
    accentColor: '#38bdf8',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'blood_demon_blade',
    name: 'Crimson Blade',
    nameAr: 'النصل القرمزي',
    price: 3400,
    baseColor: '#18181b',
    shaftColor: '#b91c1c',
    accentColor: '#ef4444',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'azure_runeblade',
    name: 'Azure Iceblade',
    nameAr: 'السيف الجليدي الأزرق',
    price: 3400,
    baseColor: '#1e3a8a',
    shaftColor: '#38bdf8',
    accentColor: '#bae6fd',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'iron_spear',
    name: 'Iron Spear',
    nameAr: 'الرمح الفولاذي',
    price: 3350,
    baseColor: '#1e293b',
    shaftColor: '#94a3b8',
    accentColor: '#e2e8f0',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'silver_rose_wand',
    name: 'Silver Rose',
    nameAr: 'الوردة الفضية',
    price: 3350,
    baseColor: '#27272a',
    shaftColor: '#94a3b8',
    accentColor: '#e2e8f0',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'ice_queen_wave',
    name: 'Ice Queen Wave',
    nameAr: 'أميرة الجليد',
    price: 3300,
    baseColor: '#1d4ed8',
    shaftColor: '#60a5fa',
    accentColor: '#dbeafe',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'snow_blossom',
    name: 'Snow Blossom',
    nameAr: 'زهر الثلج الأزرق',
    price: 3300,
    baseColor: '#0c4a6e',
    shaftColor: '#38bdf8',
    accentColor: '#f8fafc',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'violet_trident',
    name: 'Violet Trident',
    nameAr: 'الرمح البنفسجي',
    price: 3300,
    baseColor: '#581c87',
    shaftColor: '#cbd5e1',
    accentColor: '#c084fc',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'great_shark',
    name: 'Great Shark',
    nameAr: 'القرش الأبيض',
    price: 3250,
    baseColor: '#0f172a',
    shaftColor: '#64748b',
    accentColor: '#38bdf8',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'starry_ice_branch',
    name: 'Starry Ice Branch',
    nameAr: 'غصن الجليد النجمي',
    price: 3250,
    baseColor: '#0369a1',
    shaftColor: '#7dd3fc',
    accentColor: '#e0f2fe',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'snowflake_scepter',
    name: 'Snowflake Scepter',
    nameAr: 'صولجان ندفة الثلج',
    price: 3250,
    baseColor: '#1e3a8a',
    shaftColor: '#93c5fd',
    accentColor: '#e0f2fe',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'demonic_halberd',
    name: 'Obsidian Halberd',
    nameAr: 'الفأس الحديدية',
    price: 3200,
    baseColor: '#18181b',
    shaftColor: '#52525b',
    accentColor: '#dc2626',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'shadow_scythe',
    name: 'Silver Crescent',
    nameAr: 'النصل الفضي',
    price: 3200,
    baseColor: '#09090b',
    shaftColor: '#3f3f46',
    accentColor: '#cbd5e1',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'police_cuffs',
    name: 'Police Cuffs',
    nameAr: 'عصا الشرطة والأصفاد',
    price: 3200,
    baseColor: '#0f172a',
    shaftColor: '#3b82f6',
    accentColor: '#ef4444',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'crimson_spear',
    name: 'Crimson Spear',
    nameAr: 'الرمح القرمزي',
    price: 3150,
    baseColor: '#450a0a',
    shaftColor: '#dc2626',
    accentColor: '#facc15',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'hellfire_branch',
    name: 'Flame Branch',
    nameAr: 'غصن النار القرمزي',
    price: 3150,
    baseColor: '#450a0a',
    shaftColor: '#dc2626',
    accentColor: '#f97316',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'fairy_wand',
    name: 'Pastel Ribbon',
    nameAr: 'العصا الوردية',
    price: 3100,
    baseColor: '#f9a8d4',
    shaftColor: '#e9d5ff',
    accentColor: '#6ee7b7',
    isCustomArt: true,
    pattern: 'fairy_wand',
  },
  {
    id: 'royal_jade_mace',
    name: 'Royal Crimson Mace',
    nameAr: 'الصولجان الملكي القرمزي',
    price: 3100,
    baseColor: '#7f1d1d',
    shaftColor: '#b91c1c',
    accentColor: '#f59e0b',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'flaming_rose',
    name: 'Flaming Rose',
    nameAr: 'الوردة المشتعلة',
    price: 3050,
    baseColor: '#3f2e18',
    shaftColor: '#f97316',
    accentColor: '#fbbf24',
    isCustomArt: true,
    pattern: 'flaming_rose',
  },
  {
    id: 'thread_of_fate',
    name: 'Golden Thread',
    nameAr: 'الخيط الذهبي',
    price: 3050,
    baseColor: '#78350f',
    shaftColor: '#fde047',
    accentColor: '#fef08a',
    isCustomArt: true,
    pattern: 'thread_of_fate',
  },
  {
    id: 'aurora_borealis',
    name: 'Aurora Borealis',
    nameAr: 'الشفق القطبي',
    price: 3000,
    baseColor: '#064e3b',
    shaftColor: '#10b981',
    accentColor: '#34d399',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'star_moon_wand',
    name: 'Star & Moon Wand',
    nameAr: 'صولجان النجمة والقمر',
    price: 3000,
    baseColor: '#92400e',
    shaftColor: '#fbbf24',
    accentColor: '#fef08a',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'rock_guitar',
    name: 'Rock Guitar',
    nameAr: 'جيتار الروك',
    price: 3000,
    baseColor: '#27272a',
    shaftColor: '#a1a1aa',
    accentColor: '#facc15',
    isCustomArt: true,
    pattern: 'rock_guitar',
  },
  {
    id: 'ebony_gold_coil',
    name: 'Ebony Gold Coil',
    nameAr: 'الأبنوس الذهبي',
    price: 2950,
    baseColor: '#18181b',
    shaftColor: '#ca8a04',
    accentColor: '#fef08a',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'spirit_mist_hand',
    name: 'Aqua Mist',
    nameAr: 'الضباب الأزرق',
    price: 2950,
    baseColor: '#0e7490',
    shaftColor: '#a5f3fc',
    accentColor: '#e0f2fe',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'bone_spine',
    name: 'Bone Spine',
    nameAr: 'العمود الفقري',
    price: 2900,
    baseColor: '#44403c',
    shaftColor: '#a8a29e',
    accentColor: '#e7e5e4',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'golden_rose_scepter',
    name: 'Golden Rose Scepter',
    nameAr: 'صولجان الوردة الذهبية',
    price: 2900,
    baseColor: '#451a03',
    shaftColor: '#d97706',
    accentColor: '#fde047',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'airliner_jet',
    name: 'Airliner Jet',
    nameAr: 'طائرة السماء',
    price: 2850,
    baseColor: '#0284c7',
    shaftColor: '#e2e8f0',
    accentColor: '#38bdf8',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'skull_case_cue',
    name: 'Street Graffiti',
    nameAr: 'فن الشوارع',
    price: 2850,
    baseColor: '#18181b',
    shaftColor: '#f8fafc',
    accentColor: '#cbd5e1',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'swordfish',
    name: 'Swordfish',
    nameAr: 'سمكة أبو سيف',
    price: 2800,
    baseColor: '#0369a1',
    shaftColor: '#06b6d4',
    accentColor: '#67e8f9',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'abyssal_angler',
    name: 'Abyssal Angler',
    nameAr: 'رمح الأعماق',
    price: 2800,
    baseColor: '#27272a',
    shaftColor: '#2dd4bf',
    accentColor: '#67e8f9',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'coral_reef',
    name: 'Coral Reef',
    nameAr: 'الشعاب المرجانية',
    price: 2750,
    baseColor: '#b45309',
    shaftColor: '#14b8a6',
    accentColor: '#5eead4',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'ocean_wave_stick',
    name: 'Ocean Wave',
    nameAr: 'أمواج المحيط',
    price: 2750,
    baseColor: '#0c4a6e',
    shaftColor: '#0284c7',
    accentColor: '#bae6fd',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'obsidian_engraved',
    name: 'Obsidian Engraved',
    nameAr: 'الأوبسيديان المنقوش',
    price: 2700,
    baseColor: '#09090b',
    shaftColor: '#3f3f46',
    accentColor: '#a1a1aa',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'winter_birds_branch',
    name: 'Winter Birds',
    nameAr: 'عصافير الشتاء',
    price: 2700,
    baseColor: '#3f2e18',
    shaftColor: '#f8fafc',
    accentColor: '#bae6fd',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'mecha_centipede',
    name: 'Mecha Centipede',
    nameAr: 'أم أربعة وأربعين',
    price: 2650,
    baseColor: '#27272a',
    shaftColor: '#a1a1aa',
    accentColor: '#cbd5e1',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'cash_bundles',
    name: 'Cash Bundles',
    nameAr: 'حزم الأموال',
    price: 2650,
    baseColor: '#9d174d',
    shaftColor: '#22c55e',
    accentColor: '#4ade80',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'pink_serpent',
    name: 'Pink Serpent',
    nameAr: 'الشريط الوردي',
    price: 2600,
    baseColor: '#9d174d',
    shaftColor: '#ec4899',
    accentColor: '#2dd4bf',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'floating_shards',
    name: 'Floating Shards',
    nameAr: 'الشظايا الطائرة',
    price: 2600,
    baseColor: '#18181b',
    shaftColor: '#52525b',
    accentColor: '#94a3b8',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'pastel_sticker_cue',
    name: 'Pastel Stickers',
    nameAr: 'ملصقات الباستيل',
    price: 2550,
    baseColor: '#ec4899',
    shaftColor: '#f9a8d4',
    accentColor: '#fde047',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'donut_rainbow',
    name: 'Donut Rainbow',
    nameAr: 'الدونات الملونة',
    price: 2500,
    baseColor: '#ec4899',
    shaftColor: '#60a5fa',
    accentColor: '#c084fc',
    isCustomArt: true,
    pattern: 'custom_art',
  },
  {
    id: 'gold_imperial',
    name: 'Imperial Gold',
    nameAr: 'الذهب الملكي',
    price: 2400,
    baseColor: '#451a03',
    shaftColor: '#f59e0b',
    accentColor: '#fef3c7',
    pattern: 'gold_imperial',
  },
  {
    id: 'black_rose',
    name: 'Black Rose',
    nameAr: 'الوردة السوداء',
    price: 2350,
    baseColor: '#18181b',
    shaftColor: '#ca8a04',
    accentColor: '#fef08a',
    pattern: 'black_rose',
  },
  {
    id: 'night_flowers',
    name: 'Night Flowers',
    nameAr: 'زهور الليل',
    price: 2300,
    baseColor: '#1e1b4b',
    shaftColor: '#6366f1',
    accentColor: '#fb7185',
    pattern: 'night_flowers',
  },
  {
    id: 'blue_flash',
    name: 'Blue Flash',
    nameAr: 'الوميض الأزرق',
    price: 2250,
    baseColor: '#0c4a6e',
    shaftColor: '#38bdf8',
    accentColor: '#bae6fd',
    pattern: 'blue_flash',
  },
  {
    id: 'red_sparks',
    name: 'Red Sparks',
    nameAr: 'الشرار الأحمر',
    price: 2200,
    baseColor: '#450a0a',
    shaftColor: '#ef4444',
    accentColor: '#fca5a5',
    pattern: 'red_sparks',
  },
  {
    id: 'big_bucks',
    name: 'Big Bucks Cue',
    nameAr: 'عصا الثروة',
    price: 2150,
    baseColor: '#14532d',
    shaftColor: '#22c55e',
    accentColor: '#fde047',
    pattern: 'money',
  },
  {
    id: 'enforcement',
    name: 'Enforcement Cue',
    nameAr: 'عصا الدورية',
    price: 2100,
    baseColor: '#0f172a',
    shaftColor: '#3b82f6',
    accentColor: '#ef4444',
    pattern: 'police',
  },
  {
    id: 'flamboyant',
    name: 'Flamboyant Cue',
    nameAr: 'الشريط المتوهج',
    price: 2050,
    baseColor: '#831843',
    shaftColor: '#ec4899',
    accentColor: '#2dd4bf',
    pattern: 'flamboyant',
  },
  {
    id: 'rainbow',
    name: 'Rainbow Popsicle',
    nameAr: 'قوس قزح',
    price: 2000,
    baseColor: '#ec4899',
    shaftColor: '#fde047',
    accentColor: '#38bdf8',
    pattern: 'rainbow',
  },
];

export const POOL_THEMES: PoolFeltTheme[] = [
  {
    id: 'classic_blue',
    nameAr: 'الأزرق الاحترافي',
    feltLight: '#319ad9',
    feltDark: '#155d8f',
    railLight: '#8e1b18',
    railDark: '#4e0c0a',
  },
  {
    id: 'classic_green',
    nameAr: 'الأخضر الكلاسيكي',
    feltLight: '#38913b',
    feltDark: '#266d29',
    railLight: '#692d14',
    railDark: '#3f1808',
  },
  {
    id: 'royal_crimson',
    nameAr: 'الأحمر الملكي',
    feltLight: '#9e1c28',
    feltDark: '#6b1019',
    railLight: '#3d1e12',
    railDark: '#220f08',
  },
  {
    id: 'midnight_blue',
    nameAr: 'الأزرق الليلي',
    feltLight: '#1d4ed8',
    feltDark: '#1e3a8a',
    railLight: '#4a2511',
    railDark: '#2a1307',
  },
];

export function getPoolCueById(id?: string | null): PoolCueSpec {
  return POOL_CUES.find((c) => c.id === id) || POOL_CUES[0];
}

export function getPoolThemeById(id?: string | null): PoolFeltTheme {
  return POOL_THEMES.find((t) => t.id === id) || POOL_THEMES[0];
}

/**
 * Draws a stylized billiard cue stick horizontally along +X from x=startX to x=endX
 * (tip at startX, butt at endX) so it can be rotated to any aim angle on Canvas.
 */
export function drawCueStickCanvas(
  ctx: CanvasRenderingContext2D,
  cue: PoolCueSpec,
  startX: number,
  length: number
) {
  const endX = startX + length;
  const tipLen = 3;
  const ferruleLen = 4.5;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 3;

  const tipR = 1.25;
  const buttR = 3.55;

  ctx.beginPath();
  ctx.moveTo(startX, -tipR);
  ctx.lineTo(endX, -buttR);
  ctx.arc(endX, 0, buttR, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(startX, tipR);
  ctx.closePath();

  const grad = ctx.createLinearGradient(startX, 0, endX, 0);
  if (cue.pattern === 'rainbow') {
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.22, '#f97316');
    grad.addColorStop(0.4, '#ef4444');
    grad.addColorStop(0.58, '#a855f7');
    grad.addColorStop(0.78, '#3b82f6');
    grad.addColorStop(1, '#10b981');
  } else if (cue.pattern === 'money') {
    grad.addColorStop(0, '#dcfce7');
    grad.addColorStop(0.32, '#22c55e');
    grad.addColorStop(0.68, '#15803d');
    grad.addColorStop(1, '#14532d');
  } else if (cue.pattern === 'police') {
    grad.addColorStop(0, '#e2e8f0');
    grad.addColorStop(0.35, '#1d4ed8');
    grad.addColorStop(0.68, '#0f172a');
    grad.addColorStop(1, '#dc2626');
  } else if (cue.pattern === 'flamboyant') {
    grad.addColorStop(0, '#f9a8d4');
    grad.addColorStop(0.4, '#ec4899');
    grad.addColorStop(0.75, '#14b8a6');
    grad.addColorStop(1, '#831843');
  } else if (cue.pattern === 'black_rose') {
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.3, '#27272a');
    grad.addColorStop(0.72, '#ca8a04');
    grad.addColorStop(1, '#18181b');
  } else if (cue.pattern === 'red_sparks') {
    grad.addColorStop(0, '#fecaca');
    grad.addColorStop(0.32, '#ef4444');
    grad.addColorStop(0.72, '#7f1d1d');
    grad.addColorStop(1, '#18181b');
  } else if (cue.pattern === 'blue_flash') {
    grad.addColorStop(0, '#e0f2fe');
    grad.addColorStop(0.34, '#38bdf8');
    grad.addColorStop(0.72, '#0369a1');
    grad.addColorStop(1, '#082f49');
  } else if (cue.pattern === 'night_flowers') {
    grad.addColorStop(0, '#e0e7ff');
    grad.addColorStop(0.36, '#4f46e5');
    grad.addColorStop(0.72, '#be185d');
    grad.addColorStop(1, '#1e1b4b');
  } else if (cue.pattern === 'gold_imperial') {
    grad.addColorStop(0, '#fef3c7');
    grad.addColorStop(0.36, '#f59e0b');
    grad.addColorStop(0.74, '#b45309');
    grad.addColorStop(1, '#451a03');
  } else {
    grad.addColorStop(0, '#141820');
    grad.addColorStop(0.45, '#0b0e14');
    grad.addColorStop(1, '#080a0e');
  }

  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowColor = 'transparent';

  ctx.save();
  ctx.clip();

  ctx.fillStyle = cue.pattern === 'classic' ? '#1e293b' : '#0ea5e9';
  ctx.fillRect(startX, -4, tipLen, 8);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(startX + tipLen, -4, ferruleLen, 8);

  if (cue.pattern === 'classic') {
    const jointX = startX + length * 0.29;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(jointX, -4, 4.5, 8);

    const ptStart = startX + length * 0.34;
    const ptEnd = startX + length * 0.49;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(ptStart, 0);
    ctx.lineTo(ptEnd, -2.1);
    ctx.lineTo(ptEnd, -0.5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(ptStart, 0);
    ctx.lineTo(ptEnd, 2.1);
    ctx.lineTo(ptEnd, 0.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#10b981';
    ctx.fillRect(ptEnd, -4, 2, 8);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(ptEnd + 2, -4, 1, 8);

    const sleeveStart = startX + length * 0.73;
    const sleeveEnd = startX + length * 0.89;
    ctx.fillStyle = '#10b981';
    ctx.fillRect(sleeveStart, -4, 2.2, 8);
    ctx.fillRect(sleeveEnd - 2.2, -4, 2.2, 8);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(sleeveStart + 2.4, -4, 0.9, 8);
    ctx.fillRect(sleeveEnd - 3.3, -4, 0.9, 8);

    const dMid = (sleeveStart + sleeveEnd) / 2;
    const dHalfLen = (sleeveEnd - sleeveStart) * 0.28;
    for (const dy of [-1.45, 1.45]) {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(dMid - dHalfLen, dy);
      ctx.lineTo(dMid, dy - 0.95);
      ctx.lineTo(dMid + dHalfLen, dy);
      ctx.lineTo(dMid, dy + 0.95);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#090c12';
      ctx.beginPath();
      ctx.arc(dMid, dy, 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    const capStart = sleeveEnd;
    const bumperStart = startX + length * 0.962;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(capStart, -4, bumperStart - capStart, 8);
    ctx.fillStyle = '#07090d';
    ctx.fillRect(bumperStart, -4, endX - bumperStart + 6, 8);
  } else if (cue.pattern === 'red_sparks' || cue.pattern === 'blue_flash') {
    ctx.strokeStyle = cue.accentColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let px = startX + length * 0.25; px < endX - 10; px += 18) {
      ctx.moveTo(px, -1.8);
      ctx.lineTo(px + 8, 1.8);
      ctx.lineTo(px + 16, -1.5);
    }
    ctx.stroke();
  } else if (cue.pattern === 'flamboyant') {
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let px = startX + length * 0.22; px < endX - 8; px += 20) {
      ctx.moveTo(px, -2.4);
      ctx.quadraticCurveTo(px + 10, 3.0, px + 20, -2.4);
    }
    ctx.stroke();
  } else if (cue.pattern === 'black_rose' || cue.pattern === 'gold_imperial') {
    ctx.fillStyle = '#fde047';
    for (let px = startX + length * 0.3; px < endX - 12; px += 24) {
      ctx.beginPath();
      ctx.arc(px, 0, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (cue.pattern === 'money') {
    ctx.fillStyle = '#fde047';
    for (let px = startX + length * 0.26; px < endX - 12; px += 22) {
      ctx.fillRect(px, -3.5, 3.5, 7);
    }
  } else if (cue.pattern === 'police') {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(startX + length * 0.3, -4, 14, 8);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(startX + length * 0.42, -4, 14, 8);
  } else if (cue.pattern === 'night_flowers') {
    ctx.fillStyle = '#fb7185';
    for (let px = startX + length * 0.28; px < endX - 12; px += 22) {
      ctx.beginPath();
      ctx.arc(px, 0, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const gloss = ctx.createLinearGradient(0, -buttR, 0, 0);
  gloss.addColorStop(0, 'rgba(255,255,255,0.42)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(startX + tipLen + ferruleLen, -buttR, length, buttR);

  ctx.restore();

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  ctx.restore();
}

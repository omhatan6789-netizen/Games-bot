import { Resvg } from "@resvg/resvg-js";

const COVER_SPECS = {
  pool: { title: "بلياردو", sub: "POOL • 8 BALL", bg1: "#0c3b2e", bg2: "#051914", accent: "#f5c451", icon: "🎱" },
  chess: { title: "شطرنج", sub: "CHESS", bg1: "#4a2c18", bg2: "#1f1209", accent: "#d7ab71", icon: "♟️" },
  darts: { title: "السهام", sub: "DARTS", bg1: "#4a1c1a", bg2: "#1c0a09", accent: "#f59e0b", icon: "🎯" },
  chips: { title: "شيبس", sub: "CHIPS", bg1: "#1f3c66", bg2: "#0d1b30", accent: "#fb7185", icon: "🍟" },
  snowball: { title: "كرة ثلج", sub: "SNOWBALL", bg1: "#1e3a5f", bg2: "#0f2036", accent: "#7dd3fc", icon: "❄️" },
  gravity: { title: "تسلق الجاذبية", sub: "GRAVITY RUN", bg1: "#3c2415", bg2: "#1a0f08", accent: "#f59e0b", icon: "⚡" },
  connect4: { title: "كونكت فور", sub: "CONNECT 4", bg1: "#4e2e18", bg2: "#211209", accent: "#ef4444", icon: "🔴" },
  dots: { title: "نقاط ومربعات", sub: "DOTS & BOXES", bg1: "#3f2616", bg2: "#1c1008", accent: "#dfb26b", icon: "⬜" },
  wordguess: { title: "خمن الكلمة", sub: "WORD GUESS", bg1: "#1e4631", bg2: "#0c2016", accent: "#4ade80", icon: "🔤" },
  numbersort: { title: "ترتيب الأرقام", sub: "NUMBER SORT", bg1: "#432818", bg2: "#1d1009", accent: "#d7ab71", icon: "🔢" },
  memory: { title: "تطابق البطاقات", sub: "MEMORY MATCH", bg1: "#33224e", bg2: "#160d24", accent: "#c084fc", icon: "🃏" },
  find: { title: "المتشابه", sub: "SPOT MATCH", bg1: "#472518", bg2: "#1e0f09", accent: "#fbbf24", icon: "⭐" },
  numberguess: { title: "خمن الرقم", sub: "NUMBER GUESS", bg1: "#2a2342", bg2: "#120e20", accent: "#a78bfa", icon: "❓" },
  uno: { title: "أونو", sub: "UNO • 2-4 PLAYERS", bg1: "#18333b", bg2: "#0a1519", accent: "#facc15", icon: "🃏" },
};

const pngCache = new Map();

function buildCoverSvg(gameId) {
  const s = COVER_SPECS[gameId] || COVER_SPECS.pool;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${s.bg1}" />
      <stop offset="100%" stop-color="${s.bg2}" />
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="46%" r="52%">
      <stop offset="0%" stop-color="${s.accent}" stop-opacity="0.28" />
      <stop offset="100%" stop-color="${s.accent}" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="800" height="450" fill="url(#bg)" />
  <rect width="800" height="450" fill="url(#glow)" />
  <rect x="28" y="28" width="744" height="394" rx="34" fill="none" stroke="${s.accent}" stroke-opacity="0.45" stroke-width="4" />
  <rect x="44" y="44" width="712" height="362" rx="26" fill="rgba(0,0,0,0.22)" stroke="rgba(255,255,255,0.12)" stroke-width="2" />
  ${renderMotif(gameId, s.accent)}
  <text x="400" y="268" text-anchor="middle" fill="#fff7ec" font-family="DejaVu Sans, Arial, sans-serif" font-size="68" font-weight="800">${escapeXml(s.title)}</text>
  <text x="400" y="320" text-anchor="middle" fill="${s.accent}" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" font-weight="700" letter-spacing="4">${escapeXml(s.sub)}</text>
  <rect x="305" y="348" width="190" height="40" rx="20" fill="${s.accent}" fill-opacity="0.18" stroke="${s.accent}" stroke-opacity="0.6" stroke-width="2" />
  <text x="400" y="375" text-anchor="middle" fill="#fff7ec" font-family="DejaVu Sans, Arial, sans-serif" font-size="20" font-weight="700">𝒍𝒐𝒌𝒊 games</text>
</svg>`;
}

function escapeXml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderMotif(gameId, accent) {
  if (gameId === "pool") {
    return `
      <circle cx="400" cy="145" r="56" fill="#0d0d12" stroke="#f8fafc" stroke-width="4" />
      <circle cx="400" cy="145" r="24" fill="#ffffff" />
      <text x="400" y="156" text-anchor="middle" fill="#0d0d12" font-family="Arial, sans-serif" font-size="32" font-weight="900">8</text>
    `;
  }
  if (gameId === "connect4") {
    const circles = [
      [330, 118, "#ef4444"], [377, 118, "#f5c451"], [424, 118, "#1e120a"], [471, 118, "#1e120a"],
      [330, 165, "#f5c451"], [377, 165, "#ef4444"], [424, 165, "#f5c451"], [471, 165, "#ef4444"],
    ];
    return `
      <rect x="292" y="84" width="216" height="114" rx="18" fill="#5b381f" stroke="${accent}" stroke-width="3" />
      ${circles.map(([cx, cy, fill]) => `<circle cx="${cx}" cy="${cy}" r="18" fill="${fill}" />`).join("")}
    `;
  }
  if (gameId === "darts") {
    return `
      <circle cx="400" cy="142" r="58" fill="#18110c" stroke="${accent}" stroke-width="4" />
      <circle cx="400" cy="142" r="40" fill="#c7352b" stroke="#f2e3c8" stroke-width="3" />
      <circle cx="400" cy="142" r="22" fill="#257a4b" stroke="#f2e3c8" stroke-width="3" />
      <circle cx="400" cy="142" r="9" fill="#c7352b" />
    `;
  }
  if (gameId === "chess") {
    return `
      <rect x="336" y="82" width="64" height="64" rx="8" fill="#d9be93" />
      <rect x="400" y="82" width="64" height="64" rx="8" fill="#94653d" />
      <rect x="336" y="146" width="64" height="52" rx="8" fill="#94653d" />
      <rect x="400" y="146" width="64" height="52" rx="8" fill="#d9be93" />
      <circle cx="368" cy="114" r="16" fill="#1f140d" />
      <circle cx="432" cy="114" r="16" fill="#fff7ec" />
    `;
  }
  if (gameId === "chips") {
    return `
      <rect x="315" y="92" width="76" height="96" rx="14" fill="#3b82f6" stroke="#dbeafe" stroke-width="3" />
      <rect x="409" y="92" width="76" height="96" rx="14" fill="#ef4444" stroke="#fee2e2" stroke-width="3" />
      <circle cx="353" cy="140" r="22" fill="#facc15" />
      <circle cx="447" cy="140" r="22" fill="#facc15" />
    `;
  }
  if (gameId === "uno") {
    return `
      <g transform="translate(400 140)">
        <rect x="-112" y="-44" width="66" height="92" rx="12" fill="#f7c61b" transform="rotate(-14 -79 2)" stroke="#fff" stroke-opacity="0.35" stroke-width="3" />
        <rect x="-56" y="-50" width="66" height="92" rx="12" fill="#43a047" transform="rotate(-5 -23 -4)" stroke="#fff" stroke-opacity="0.35" stroke-width="3" />
        <rect x="0" y="-48" width="66" height="92" rx="12" fill="#1e6de6" transform="rotate(6 33 -2)" stroke="#fff" stroke-opacity="0.35" stroke-width="3" />
        <rect x="52" y="-40" width="66" height="92" rx="12" fill="#e53935" transform="rotate(15 85 6)" stroke="#fff" stroke-opacity="0.35" stroke-width="3" />
      </g>
    `;
  }
  return `
    <circle cx="400" cy="142" r="54" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="4" />
    <polygon points="400,104 413,130 442,134 421,154 426,182 400,168 374,182 379,154 358,134 387,130" fill="${accent}" />
  `;
}

export function isValidGameCoverId(gameId) {
  return typeof gameId === "string" && Object.hasOwn(COVER_SPECS, gameId);
}

export function renderGameCoverPng(gameId) {
  if (!isValidGameCoverId(gameId)) return null;
  const cached = pngCache.get(gameId);
  if (cached) return cached;
  const svg = buildCoverSvg(gameId);
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: 800 },
  });
  const buf = Buffer.from(resvg.render().asPng());
  pngCache.set(gameId, buf);
  return buf;
}

import fs from "node:fs";
import path from "node:path";
import { Resvg } from "@resvg/resvg-js";

const UNO_COVER_PATH = path.resolve(process.cwd(), "src/assets/images/uno_cover.jpg");
const MEMORY_COVER_PATH = path.resolve(process.cwd(), "src/assets/images/covers/memory.png");

const COVER_SPECS = {
  uno: { title: "اونو", fontSize: 108 },
  pool: { title: "بلياردو", fontSize: 92 },
  chess: { title: "شطرنج", fontSize: 94 },
  darts: { title: "السهام", fontSize: 92 },
  chips: { title: "شيبس", fontSize: 98 },
  snowball: { title: "كرة ثلج", fontSize: 82 },
  connect4: { title: "كونكت فور", fontSize: 74 },
  dots: { title: "نقاط ومربعات", fontSize: 64 },
  wordguess: { title: "خمن الكلمة", fontSize: 70 },
  numbersort: { title: "ترتيب الأرقام", fontSize: 62 },
  memory: { title: "تطابق البطاقات", fontSize: 60 },
  find: { title: "المتشابه", fontSize: 84 },
  numberguess: { title: "خمن الرقم", fontSize: 72 },
  ultimatexo: { title: "إكس أو المطورة", fontSize: 56 },
  battleship: { title: "معركة السفن", fontSize: 64 },
  stacktower: { title: "برج التوازن", fontSize: 64 },
};

const pngCache = new Map();

function escapeXml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Crisp illustrated mini-icon placed inside the tilted yellow square badge above the title. */
function renderBadgeIcon(gameId) {
  switch (gameId) {
    case "pool":
      return `
        <circle cx="0" cy="0" r="24" fill="#141821" stroke="#0d1016" stroke-width="3" />
        <circle cx="0" cy="0" r="11" fill="#ffffff" />
        <text x="0" y="6" text-anchor="middle" fill="#141821" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="900">8</text>
      `;
    case "chess":
      return `
        <g transform="translate(0 2)">
          <circle cx="0" cy="-16" r="8" fill="#1a1e28" />
          <path d="M-13,-4 L13,-4 L9,11 L15,19 L-15,19 L-9,11 Z" fill="#1a1e28" stroke="#101218" stroke-width="2" />
          <rect x="-17" y="18" width="34" height="6" rx="3" fill="#fff7ec" stroke="#141821" stroke-width="2.5" />
        </g>
      `;
    case "darts":
      return `
        <circle cx="0" cy="0" r="24" fill="#ff2e4c" stroke="#141821" stroke-width="3.5" />
        <circle cx="0" cy="0" r="15" fill="#ffffff" />
        <circle cx="0" cy="0" r="7" fill="#176bff" />
      `;
    case "chips":
      return `
        <rect x="-20" y="-14" width="19" height="28" rx="4" fill="#ff2e4c" stroke="#141821" stroke-width="3" transform="rotate(-10 -10 0)" />
        <rect x="1" y="-14" width="19" height="28" rx="4" fill="#176bff" stroke="#141821" stroke-width="3" transform="rotate(10 10 0)" />
        <circle cx="-10" cy="0" r="4" fill="#ffd22b" />
        <circle cx="10" cy="0" r="4" fill="#ffd22b" />
      `;
    case "snowball":
      return `
        <circle cx="-6" cy="4" r="16" fill="#ffffff" stroke="#141821" stroke-width="3" />
        <circle cx="-10" cy="-2" r="5" fill="#bae6fd" />
        <circle cx="13" cy="-10" r="9" fill="#e0f2fe" stroke="#141821" stroke-width="3" />
      `;
    case "connect4":
      return `
        <rect x="-23" y="-19" width="46" height="38" rx="8" fill="#176bff" stroke="#141821" stroke-width="3.5" />
        <circle cx="-10" cy="-6" r="6.5" fill="#ff2e4c" stroke="#141821" stroke-width="1.5" />
        <circle cx="10" cy="-6" r="6.5" fill="#ffffff" stroke="#141821" stroke-width="1.5" />
        <circle cx="-10" cy="8" r="6.5" fill="#ffd22b" stroke="#141821" stroke-width="1.5" />
        <circle cx="10" cy="8" r="6.5" fill="#ff2e4c" stroke="#141821" stroke-width="1.5" />
      `;
    case "dots":
      return `
        <rect x="-14" y="-14" width="28" height="28" rx="4" fill="#2ac72b" fill-opacity="0.35" stroke="#141821" stroke-width="3" />
        <circle cx="-14" cy="-14" r="5" fill="#141821" />
        <circle cx="14" cy="-14" r="5" fill="#141821" />
        <circle cx="-14" cy="14" r="5" fill="#141821" />
        <circle cx="14" cy="14" r="5" fill="#141821" />
      `;
    case "wordguess":
      return `
        <rect x="-21" y="-18" width="20" height="20" rx="5" fill="#2ac72b" stroke="#141821" stroke-width="3" />
        <rect x="2" y="-14" width="20" height="20" rx="5" fill="#176bff" stroke="#141821" stroke-width="3" />
        <rect x="-10" y="4" width="20" height="18" rx="5" fill="#ff2e4c" stroke="#141821" stroke-width="3" />
      `;
    case "numbersort":
      return `
        <rect x="-22" y="-16" width="18" height="30" rx="5" fill="#176bff" stroke="#141821" stroke-width="3" />
        <rect x="4" y="-20" width="18" height="34" rx="5" fill="#ff2e4c" stroke="#141821" stroke-width="3" />
        <text x="-13" y="5" text-anchor="middle" fill="#fff" font-family="DejaVu Sans, Arial, sans-serif" font-size="14" font-weight="900">1</text>
        <text x="13" y="3" text-anchor="middle" fill="#fff" font-family="DejaVu Sans, Arial, sans-serif" font-size="14" font-weight="900">2</text>
      `;
    case "memory":
      return `
        <rect x="-18" y="-18" width="22" height="32" rx="5" fill="#176bff" stroke="#141821" stroke-width="3" transform="rotate(-10 -7 -2)" />
        <rect x="-2" y="-15" width="22" height="32" rx="5" fill="#ff2e4c" stroke="#141821" stroke-width="3" transform="rotate(8 9 1)" />
      `;
    case "find":
      return `
        <polygon points="0,-22 6,-7 22,-7 9,3 14,19 0,9 -14,19 -9,3 -22,-7 -6,-7" fill="#ff2e4c" stroke="#141821" stroke-width="3" stroke-linejoin="round" />
      `;
    case "numberguess":
      return `
        <text x="0" y="13" text-anchor="middle" fill="#141821" font-family="DejaVu Sans, Arial, sans-serif" font-size="38" font-weight="900">?</text>
      `;
    case "ultimatexo":
      return `
        <path d="M-22,-10 H22 M-22,10 H22 M-10,-22 V22 M10,-22 V22" stroke="#141821" stroke-width="3.5" stroke-linecap="round" />
        <path d="M-20,-20 L-13,-13 M-13,-20 L-20,-13" stroke="#ff2e4c" stroke-width="3.5" stroke-linecap="round" />
        <circle cx="0" cy="0" r="5" fill="none" stroke="#176bff" stroke-width="3.5" />
        <path d="M13,13 L20,20 M20,13 L13,20" stroke="#ff2e4c" stroke-width="3.5" stroke-linecap="round" />
      `;
    case "battleship":
      return `
        <path d="M-24,6 L24,6 L17,18 L-17,18 Z" fill="#1e293b" stroke="#141821" stroke-width="3" stroke-linejoin="round" />
        <rect x="-12" y="-6" width="20" height="12" rx="3" fill="#64748b" stroke="#141821" stroke-width="2.5" />
        <rect x="-5" y="-14" width="7" height="8" rx="2" fill="#ff2e4c" stroke="#141821" stroke-width="2.5" />
        <line x1="6" y1="0" x2="21" y2="-4" stroke="#141821" stroke-width="3.5" stroke-linecap="round" />
      `;
    case "stacktower":
      return `
        <rect x="-22" y="10" width="44" height="10" rx="3" fill="#176bff" stroke="#141821" stroke-width="2.5" />
        <rect x="-18" y="-2" width="36" height="11" rx="3" fill="#2ac72b" stroke="#141821" stroke-width="2.5" />
        <rect x="-13" y="-14" width="26" height="11" rx="3" fill="#ff2e4c" stroke="#141821" stroke-width="2.5" />
        <rect x="-8" y="-24" width="16" height="9" rx="3" fill="#ffd22b" stroke="#141821" stroke-width="2.5" />
      `;
    default: // uno fallback
      return `
        <rect x="-16" y="-22" width="32" height="44" rx="6" fill="#22262c" stroke="#141821" stroke-width="3.5" />
        <path d="M-8,-10 L8,-10 L8,0 L0,10 L-8,0 Z" fill="#ff1f38" />
        <path d="M0,-10 L8,-10 L8,0 L0,0 Z" fill="#ffce14" />
        <path d="M-8,0 L0,0 L0,10 L-8,10 Z" fill="#2ac72b" />
        <path d="M0,0 L8,0 L8,10 L0,10 Z" fill="#176bff" />
      `;
  }
}

/** Crisp illustrated artwork inside the left tilted white-framed screen (matching the attached UNO cover style!). */
function renderScreenArtwork(gameId) {
  switch (gameId) {
    case "pool":
      return `
        <!-- Felt tabletop inside screen -->
        <rect x="38" y="34" width="524" height="316" rx="22" fill="#116b4f" stroke="#141821" stroke-width="6" />
        <rect x="54" y="50" width="492" height="284" rx="16" fill="#188762" />
        <!-- Corner pockets -->
        <circle cx="58" cy="54" r="18" fill="#111821" />
        <circle cx="542" cy="54" r="18" fill="#111821" />
        <circle cx="58" cy="330" r="18" fill="#111821" />
        <circle cx="542" cy="330" r="18" fill="#111821" />
        <!-- Triangle rack of vivid billiard balls -->
        <g transform="translate(335 190)">
          <circle cx="0" cy="0" r="30" fill="#161922" stroke="#ffffff" stroke-opacity="0.25" stroke-width="3" />
          <circle cx="0" cy="0" r="13" fill="#ffffff" />
          <text x="0" y="7" text-anchor="middle" fill="#161922" font-family="DejaVu Sans, Arial, sans-serif" font-size="18" font-weight="900">8</text>
          <circle cx="54" cy="-32" r="26" fill="#ff2e4c" stroke="#141821" stroke-width="3" />
          <circle cx="54" cy="32" r="26" fill="#176bff" stroke="#141821" stroke-width="3" />
          <circle cx="106" cy="-62" r="25" fill="#ffd22b" stroke="#141821" stroke-width="3" />
          <circle cx="106" cy="0" r="25" fill="#2ac72b" stroke="#141821" stroke-width="3" />
          <circle cx="106" cy="62" r="25" fill="#a855f7" stroke="#141821" stroke-width="3" />
        </g>
        <!-- Cue stick aiming at white cue ball -->
        <line x1="88" y1="252" x2="210" y2="214" stroke="#141821" stroke-width="22" stroke-linecap="round" />
        <line x1="88" y1="252" x2="210" y2="214" stroke="#eab676" stroke-width="14" stroke-linecap="round" />
        <circle cx="242" cy="202" r="28" fill="#ffffff" stroke="#141821" stroke-width="4" />
        <circle cx="234" cy="193" r="6" fill="#dbeafe" />
      `;
    case "chess":
      return `
        <g transform="translate(115 48)">
          <rect x="0" y="0" width="370" height="290" rx="22" fill="#5c3820" stroke="#141821" stroke-width="6" />
          ${[0, 1, 2, 3].map((r) =>
            [0, 1, 2, 3, 4].map((c) => {
              const fill = (r + c) % 2 === 0 ? "#f5deb3" : "#9c6239";
              return `<rect x="${20 + c * 66}" y="${16 + r * 64}" width="66" height="64" fill="${fill}" />`;
            }).join("")
          ).join("")}
          <!-- Bold Dark King -->
          <g transform="translate(152 135)">
            <rect x="-4" y="-66" width="8" height="22" rx="3" fill="#181c26" stroke="#ffffff" stroke-width="2" />
            <rect x="-11" y="-59" width="22" height="8" rx="3" fill="#181c26" stroke="#ffffff" stroke-width="2" />
            <path d="M-24,-10 L-16,-44 L16,-44 L24,-10 Z" fill="#181c26" stroke="#ffffff" stroke-width="3" />
            <path d="M-30,36 L-20,-10 L20,-10 L30,36 Z" fill="#181c26" stroke="#ffffff" stroke-width="3" />
            <rect x="-36" y="34" width="72" height="16" rx="8" fill="#181c26" stroke="#ffffff" stroke-width="3" />
          </g>
          <!-- Bold White Queen -->
          <g transform="translate(278 145)">
            <path d="M-28,-38 L-16,-8 L-4,-42 L0,-8 L4,-42 L16,-8 L28,-38 L22,2 L-22,2 Z" fill="#fffaf0" stroke="#141821" stroke-width="3.5" stroke-linejoin="round" />
            <path d="M-26,34 L-18,0 L18,0 L26,34 Z" fill="#fffaf0" stroke="#141821" stroke-width="3.5" />
            <rect x="-32" y="32" width="64" height="15" rx="7.5" fill="#fffaf0" stroke="#141821" stroke-width="3.5" />
          </g>
        </g>
      `;
    case "darts":
      return `
        <g transform="translate(300 192)">
          <circle cx="0" cy="0" r="138" fill="#141821" />
          <circle cx="0" cy="0" r="122" fill="#fff8eb" stroke="#141821" stroke-width="5" />
          <circle cx="0" cy="0" r="92" fill="#ff2e4c" stroke="#141821" stroke-width="4" />
          <circle cx="0" cy="0" r="62" fill="#fff8eb" stroke="#141821" stroke-width="4" />
          <circle cx="0" cy="0" r="36" fill="#2ac72b" stroke="#141821" stroke-width="4" />
          <circle cx="0" cy="0" r="16" fill="#ff2e4c" stroke="#141821" stroke-width="3" />
          <!-- Flying dart hitting bullseye -->
          <g transform="rotate(-32)">
            <line x1="12" y1="0" x2="148" y2="0" stroke="#141821" stroke-width="14" stroke-linecap="round" />
            <line x1="12" y1="0" x2="128" y2="0" stroke="#ffd22b" stroke-width="7" stroke-linecap="round" />
            <polygon points="100,-4 156,-28 142,0 156,28 100,4" fill="#176bff" stroke="#141821" stroke-width="3.5" stroke-linejoin="round" />
          </g>
        </g>
      `;
    case "chips":
      return `
        <g transform="translate(300 196)">
          <!-- Red vs Blue bags -->
          <g transform="translate(-108 6) rotate(-10)">
            <rect x="-76" y="-102" width="152" height="204" rx="22" fill="#176bff" stroke="#141821" stroke-width="7" />
            <rect x="-60" y="-86" width="120" height="32" rx="10" fill="#60a5fa" />
            <circle cx="0" cy="18" r="46" fill="#ffd22b" stroke="#141821" stroke-width="5" />
            <ellipse cx="0" cy="18" rx="30" ry="18" fill="#fbbf24" />
          </g>
          <g transform="translate(108 6) rotate(10)">
            <rect x="-76" y="-102" width="152" height="204" rx="22" fill="#ff2e4c" stroke="#141821" stroke-width="7" />
            <rect x="-60" y="-86" width="120" height="32" rx="10" fill="#fb7185" />
            <circle cx="0" cy="18" r="46" fill="#ffd22b" stroke="#141821" stroke-width="5" />
            <ellipse cx="0" cy="18" rx="30" ry="18" fill="#fbbf24" />
          </g>
          <circle cx="0" cy="0" r="34" fill="#ffd22b" stroke="#141821" stroke-width="6" />
          <text x="0" y="10" text-anchor="middle" fill="#141821" font-family="DejaVu Sans, Arial, sans-serif" font-size="24" font-weight="900">VS</text>
        </g>
      `;
    case "snowball":
      return `
        <rect x="34" y="34" width="532" height="316" rx="22" fill="#bfe6ff" />
        <ellipse cx="300" cy="316" rx="270" ry="70" fill="#f8fdff" stroke="#141821" stroke-width="5" />
        <!-- Big crisp snowballs & motion swoosh -->
        <path d="M120 220 Q280 95 450 185" fill="none" stroke="#176bff" stroke-width="10" stroke-dasharray="16 14" stroke-linecap="round" />
        <circle cx="152" cy="212" r="54" fill="#ffffff" stroke="#141821" stroke-width="7" />
        <circle cx="136" cy="194" r="16" fill="#e0f2fe" />
        <circle cx="436" cy="182" r="68" fill="#ffffff" stroke="#141821" stroke-width="7" />
        <circle cx="416" cy="158" r="20" fill="#dbeafe" />
        <circle cx="304" cy="116" r="24" fill="#e0f2fe" stroke="#141821" stroke-width="5" />
        <!-- Sparkle stars -->
        <polygon points="236,80 242,96 258,102 242,108 236,124 230,108 214,102 230,96" fill="#176bff" />
        <polygon points="496,86 501,99 514,104 501,109 496,122 491,109 478,104 491,99" fill="#ffffff" stroke="#141821" stroke-width="2" />
      `;
    case "connect4":
      return `
        <g transform="translate(86 52)">
          <rect x="0" y="0" width="428" height="284" rx="28" fill="#176bff" stroke="#141821" stroke-width="8" />
          ${[0, 1, 2].map((r) =>
            [0, 1, 2, 3, 4].map((c) => {
              const colors = [
                ["#d7f1ff", "#ff2e4c", "#ffd22b", "#d7f1ff", "#ff2e4c"],
                ["#ffd22b", "#ffd22b", "#ff2e4c", "#ffd22b", "#d7f1ff"],
                ["#ff2e4c", "#ff2e4c", "#ffd22b", "#ff2e4c", "#ffd22b"],
              ];
              return `<circle cx="${58 + c * 78}" cy="${58 + r * 84}" r="30" fill="${colors[r][c]}" stroke="#141821" stroke-width="5" />`;
            }).join("")
          ).join("")}
        </g>
      `;
    case "dots":
      return `
        <g transform="translate(150 60)">
          <!-- Filled winning squares -->
          <rect x="10" y="10" width="140" height="130" fill="#ff2e4c" fill-opacity="0.72" />
          <rect x="150" y="140" width="140" height="130" fill="#176bff" fill-opacity="0.72" />
          <rect x="150" y="10" width="140" height="130" fill="#ffd22b" fill-opacity="0.4" />
          <!-- Lines -->
          <path d="M10 10 H290 M10 140 H290 M10 270 H290 M10 10 V270 M150 10 V270 M290 10 V270" stroke="#141821" stroke-width="10" stroke-linecap="round" />
          <!-- Bold dots -->
          ${[10, 150, 290].map((x) =>
            [10, 140, 270].map((y) =>
              `<circle cx="${x}" cy="${y}" r="14" fill="#ffffff" stroke="#141821" stroke-width="6" />`
            ).join("")
          ).join("")}
        </g>
      `;
    case "wordguess":
      return `
        <g transform="translate(300 192)">
          ${[
            { x: 168, y: -62, bg: "#2ac72b", ch: "ك" },
            { x: 56, y: -62, bg: "#ffd22b", ch: "ل" },
            { x: -56, y: -62, bg: "#176bff", ch: "م" },
            { x: -168, y: -62, bg: "#ff2e4c", ch: "ة" },
          ].map((t) => `
            <rect x="${t.x - 46}" y="${t.y - 46}" width="92" height="92" rx="20" fill="${t.bg}" stroke="#141821" stroke-width="6" />
            <text x="${t.x}" y="${t.y + 18}" text-anchor="middle" fill="#ffffff" stroke="#141821" stroke-width="5" paint-order="stroke fill" font-family="Noto Kufi Arabic, Noto Sans Arabic, DejaVu Sans, sans-serif" font-size="48" font-weight="900">${t.ch}</text>
          `).join("")}
          <!-- Empty guess row below -->
          ${[-168, -56, 56, 168].map((x) => `
            <rect x="${x - 42}" y="24" width="84" height="84" rx="18" fill="#ffffff" stroke="#141821" stroke-width="6" />
          `).join("")}
        </g>
      `;
    case "numbersort":
      return `
        <g transform="translate(300 192)">
          ${[
            { x: -164, h: 120, bg: "#ff2e4c", n: "1" },
            { x: -56, h: 160, bg: "#2ac72b", n: "2" },
            { x: 52, h: 200, bg: "#ffd22b", n: "3" },
            { x: 160, h: 240, bg: "#176bff", n: "4" },
          ].map((b) => `
            <rect x="${b.x - 44}" y="${120 - b.h}" width="88" height="${b.h}" rx="20" fill="${b.bg}" stroke="#141821" stroke-width="6" />
            <text x="${b.x}" y="${120 - b.h / 2 + 18}" text-anchor="middle" fill="#ffffff" stroke="#141821" stroke-width="6" paint-order="stroke fill" font-family="DejaVu Sans, Arial, sans-serif" font-size="52" font-weight="900">${b.n}</text>
          `).join("")}
        </g>
      `;
    case "memory":
      return `
        <g transform="translate(300 192)">
          <g transform="translate(-145 4) rotate(-8)">
            <rect x="-66" y="-94" width="132" height="188" rx="22" fill="#176bff" stroke="#141821" stroke-width="7" />
            <text x="0" y="22" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, Arial, sans-serif" font-size="68" font-weight="900">?</text>
          </g>
          <g transform="translate(0 -10) rotate(2)">
            <rect x="-68" y="-98" width="136" height="196" rx="22" fill="#ffd22b" stroke="#141821" stroke-width="7" />
            <polygon points="0,-42 13,-12 46,-10 20,12 28,44 0,26 -28,44 -20,12 -46,-10 -13,-12" fill="#ff2e4c" stroke="#141821" stroke-width="5" stroke-linejoin="round" />
          </g>
          <g transform="translate(145 6) rotate(9)">
            <rect x="-66" y="-94" width="132" height="188" rx="22" fill="#2ac72b" stroke="#141821" stroke-width="7" />
            <polygon points="0,-38 12,-10 42,-8 18,12 26,40 0,24 -26,40 -18,12 -42,-8 -12,-10" fill="#ffd22b" stroke="#141821" stroke-width="5" stroke-linejoin="round" />
          </g>
        </g>
      `;
    case "find":
      return `
        <g transform="translate(300 192)">
          <circle cx="-118" cy="0" r="106" fill="#fffdf5" stroke="#141821" stroke-width="7" />
          <circle cx="118" cy="0" r="106" fill="#fffdf5" stroke="#141821" stroke-width="7" />
          <!-- Left symbols -->
          <polygon points="-118,-56 -104,-24 -70,-22 -96,0 -88,34 -118,16 -148,34 -140,0 -166,-22 -132,-24" fill="#ffd22b" stroke="#141821" stroke-width="4" />
          <circle cx="-154" cy="48" r="24" fill="#176bff" stroke="#141821" stroke-width="4" />
          <rect x="-102" y="28" width="42" height="42" rx="10" fill="#2ac72b" stroke="#141821" stroke-width="4" />
          <!-- Right symbols with matching star -->
          <polygon points="118,-56 132,-24 166,-22 140,0 148,34 118,16 88,34 96,0 70,-22 104,-24" fill="#ffd22b" stroke="#141821" stroke-width="4" />
          <circle cx="154" cy="48" r="24" fill="#ff2e4c" stroke="#141821" stroke-width="4" />
          <rect x="64" y="28" width="42" height="42" rx="10" fill="#a855f7" stroke="#141821" stroke-width="4" />
        </g>
      `;
    case "numberguess":
      return `
        <g transform="translate(300 192)">
          <rect x="-166" y="-108" width="332" height="216" rx="34" fill="#ffffff" stroke="#141821" stroke-width="8" />
          <text x="0" y="34" text-anchor="middle" fill="#176bff" stroke="#141821" stroke-width="10" paint-order="stroke fill" font-family="DejaVu Sans, Arial, sans-serif" font-size="112" font-weight="900">42</text>
          <polygon points="-108,-68 -88,-34 -128,-34" fill="#2ac72b" stroke="#141821" stroke-width="4" stroke-linejoin="round" />
          <polygon points="108,68 88,34 128,34" fill="#ff2e4c" stroke="#141821" stroke-width="4" stroke-linejoin="round" />
        </g>
      `;
    case "ultimatexo":
      return `
        <rect x="28" y="28" width="544" height="328" fill="#172033" />
        <g transform="translate(158 52)">
          <rect x="0" y="0" width="284" height="284" rx="22" fill="#0f172a" stroke="#ffd22b" stroke-width="7" />
          <path d="M95,12 V272 M189,12 V272 M12,95 H272 M12,189 H272" stroke="#f8fafc" stroke-width="7" stroke-linecap="round" />
          <!-- Mini board 0,0 won by X -->
          <rect x="12" y="12" width="76" height="76" rx="12" fill="#ff2e4c" fill-opacity="0.28" stroke="#ff2e4c" stroke-width="3" />
          <path d="M29,29 L71,71 M71,29 L29,71" stroke="#ff4d67" stroke-width="11" stroke-linecap="round" />
          <!-- Center mini board active -->
          <rect x="103" y="103" width="78" height="78" rx="12" fill="#ffd22b" fill-opacity="0.18" stroke="#ffd22b" stroke-width="4" />
          <path d="M129,110 V174 M155,110 V174 M110,129 H174 M110,155 H174" stroke="#94a3b8" stroke-width="2.5" />
          <circle cx="142" cy="142" r="9" fill="none" stroke="#38bdf8" stroke-width="4" />
          <!-- Bottom-right won by O -->
          <rect x="196" y="196" width="76" height="76" rx="12" fill="#176bff" fill-opacity="0.28" stroke="#38bdf8" stroke-width="3" />
          <circle cx="234" cy="234" r="22" fill="none" stroke="#38bdf8" stroke-width="11" />
          <!-- Top-right mini marks -->
          <path d="M210,28 L226,44 M226,28 L210,44" stroke="#ff4d67" stroke-width="5" stroke-linecap="round" />
          <circle cx="252" cy="64" r="9" fill="none" stroke="#38bdf8" stroke-width="4" />
          <!-- Bottom-left won by X -->
          <rect x="12" y="196" width="76" height="76" rx="12" fill="#ff2e4c" fill-opacity="0.22" stroke="#ff2e4c" stroke-width="3" />
          <path d="M29,213 L71,255 M71,213 L29,255" stroke="#ff4d67" stroke-width="11" stroke-linecap="round" />
        </g>
      `;
    case "battleship":
      return `
        <rect x="28" y="28" width="544" height="328" fill="#0b2844" />
        <!-- Radar circles -->
        <circle cx="300" cy="192" r="140" fill="none" stroke="#22d3ee" stroke-opacity="0.28" stroke-width="3" />
        <circle cx="300" cy="192" r="90" fill="none" stroke="#22d3ee" stroke-opacity="0.34" stroke-width="3" />
        <line x1="80" y1="192" x2="520" y2="192" stroke="#22d3ee" stroke-opacity="0.2" stroke-width="2" />
        <line x1="300" y1="40" x2="300" y2="344" stroke="#22d3ee" stroke-opacity="0.2" stroke-width="2" />
        <!-- Grid squares -->
        <g opacity="0.22" stroke="#7dd3fc" stroke-width="2">
          <path d="M110,72 H490 M110,132 H490 M110,252 H490 M110,312 H490 M170,40 V344 M230,40 V344 M370,40 V344 M430,40 V344" />
        </g>
        <!-- Stylized warship hull -->
        <g transform="translate(270 198) rotate(-8)">
          <rect x="-132" y="-34" width="264" height="68" rx="34" fill="#334155" stroke="#141821" stroke-width="7" />
          <rect x="-86" y="-22" width="142" height="44" rx="14" fill="#64748b" stroke="#141821" stroke-width="5" />
          <circle cx="-40" cy="0" r="16" fill="#ff2e4c" stroke="#141821" stroke-width="4" />
          <circle cx="18" cy="0" r="16" fill="#ffd22b" stroke="#141821" stroke-width="4" />
          <rect x="70" y="-12" width="34" height="24" rx="8" fill="#cbd5e1" stroke="#141821" stroke-width="4" />
        </g>
        <!-- Hit explosion badge -->
        <g transform="translate(232 184)">
          <polygon points="0,-34 9,-11 33,-14 16,4 28,27 4,17 -14,32 -12,7 -35,-2 -10,-12" fill="#ffd22b" stroke="#141821" stroke-width="4" stroke-linejoin="round" />
          <circle cx="0" cy="2" r="12" fill="#ff2e4c" />
        </g>
        <!-- Water miss ripple -->
        <circle cx="438" cy="118" r="22" fill="none" stroke="#e0f2fe" stroke-width="6" />
        <circle cx="438" cy="118" r="7" fill="#ffffff" />
      `;
    case "stacktower":
      return `
        <defs>
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1e1b4b" />
            <stop offset="55%" stop-color="#7c3aed" />
            <stop offset="100%" stop-color="#fb7185" />
          </linearGradient>
        </defs>
        <rect x="28" y="28" width="544" height="328" fill="url(#skyGrad)" />
        <!-- Stars -->
        <circle cx="96" cy="78" r="4" fill="#fff" opacity="0.8" />
        <circle cx="486" cy="88" r="5" fill="#fff" opacity="0.9" />
        <circle cx="412" cy="64" r="3" fill="#fff" opacity="0.7" />
        <circle cx="164" cy="118" r="3" fill="#fff" opacity="0.7" />
        <!-- Stacked colorful beveled blocks -->
        <g stroke="#141821" stroke-width="6" stroke-linejoin="round">
          <rect x="136" y="294" width="328" height="44" rx="12" fill="#176bff" />
          <rect x="158" y="250" width="284" height="44" rx="12" fill="#06b6d4" />
          <rect x="184" y="206" width="232" height="44" rx="12" fill="#2ac72b" />
          <rect x="206" y="162" width="188" height="44" rx="12" fill="#ffd22b" />
          <rect x="228" y="118" width="144" height="44" rx="12" fill="#ff2e4c" />
          <!-- Moving top block -->
          <rect x="160" y="64" width="144" height="40" rx="12" fill="#fb923c" />
        </g>
        <!-- Falling trimmed slice -->
        <g transform="translate(418 142) rotate(22)">
          <rect x="-24" y="-18" width="48" height="36" rx="8" fill="#ff2e4c" stroke="#141821" stroke-width="5" />
        </g>
      `;
    default: // UNO fallback artwork
      return `
        <g transform="translate(300 196)">
          <g transform="translate(-138 6) rotate(-14)">
            <rect x="-56" y="-82" width="112" height="164" rx="20" fill="#ffce14" stroke="#141821" stroke-width="6" />
            <rect x="-42" y="-68" width="84" height="136" rx="12" fill="#e09700" />
            <circle cx="0" cy="4" r="24" fill="none" stroke="#fff" stroke-width="9" />
            <line x1="-16" y1="20" x2="16" y2="-12" stroke="#fff" stroke-width="9" />
          </g>
          <g transform="translate(-44 -4) rotate(-5)">
            <rect x="-56" y="-82" width="112" height="164" rx="20" fill="#2ac72b" stroke="#141821" stroke-width="6" />
            <rect x="-42" y="-68" width="84" height="136" rx="12" fill="#0a6c14" />
            <text x="0" y="24" text-anchor="middle" fill="#fff" font-family="DejaVu Sans, Arial, sans-serif" font-size="68" font-weight="900">0</text>
          </g>
          <g transform="translate(50 -2) rotate(5)">
            <rect x="-56" y="-82" width="112" height="164" rx="20" fill="#176bff" stroke="#141821" stroke-width="6" />
            <rect x="-42" y="-68" width="84" height="136" rx="12" fill="#0b3ea2" />
            <rect x="-6" y="-18" width="26" height="40" rx="6" fill="#fff" />
            <rect x="-24" y="-4" width="26" height="40" rx="6" fill="#fff" stroke="#0b3ea2" stroke-width="5" />
          </g>
          <g transform="translate(142 8) rotate(13)">
            <rect x="-56" y="-82" width="112" height="164" rx="20" fill="#ff1f38" stroke="#141821" stroke-width="6" />
            <rect x="-42" y="-68" width="84" height="136" rx="12" fill="#22262c" />
            <rect x="-22" y="-22" width="20" height="20" rx="4" fill="#ff1f38" />
            <rect x="2" y="-22" width="20" height="20" rx="4" fill="#ffce14" />
            <rect x="-22" y="2" width="20" height="20" rx="4" fill="#2ac72b" />
            <rect x="2" y="2" width="20" height="20" rx="4" fill="#176bff" />
          </g>
        </g>
      `;
  }
}

/** Shared purple rounded-screen + yellow badge + bold white title + yellow "تحداني" button template. */
function buildCoverSvg(gameId) {
  const s = COVER_SPECS[gameId] || COVER_SPECS.pool;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
  <defs>
    <linearGradient id="purpleBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#8034e3" />
      <stop offset="100%" stop-color="#6020be" />
    </linearGradient>
    <clipPath id="screenClip">
      <rect x="28" y="28" width="544" height="328" rx="28" />
    </clipPath>
  </defs>

  <!-- Vibrant purple background -->
  <rect width="1280" height="720" fill="url(#purpleBg)" />

  <!-- Subtle bottom rolling purple hills -->
  <path d="M0,565 Q300,500 620,575 T1280,535 L1280,720 L0,720 Z" fill="#5e1ebc" opacity="0.72" />
  <path d="M0,625 Q380,560 760,640 T1280,605 L1280,720 L0,720 Z" fill="#5118a6" opacity="0.65" />

  <!-- Soft translucent lavender capsule clouds near top -->
  <g fill="#ffffff" opacity="0.16">
    <rect x="88" y="54" width="176" height="50" rx="25" />
    <rect x="136" y="26" width="102" height="50" rx="25" />
    <rect x="944" y="72" width="182" height="48" rx="24" />
    <rect x="992" y="42" width="96" height="48" rx="24" />
  </g>

  <!-- Left tilted white-framed rounded tablet screen with custom game artwork -->
  <g transform="translate(88 182) rotate(-3.2 300 192)">
    <!-- Solid cartoon drop shadow -->
    <rect x="10" y="14" width="600" height="384" rx="44" fill="#3a127a" opacity="0.55" />
    <!-- Outer thick black border & white tablet frame -->
    <rect x="0" y="0" width="600" height="384" rx="44" fill="#ffffff" stroke="#141821" stroke-width="10" />
    <!-- Inner light-blue screen canvas -->
    <rect x="28" y="28" width="544" height="328" rx="28" fill="#d7f1ff" stroke="#141821" stroke-width="5" />
    <g clip-path="url(#screenClip)">
      ${renderScreenArtwork(gameId)}
    </g>
    <!-- Crisp inner outline overlay -->
    <rect x="28" y="28" width="544" height="328" rx="28" fill="none" stroke="#141821" stroke-width="5" />
  </g>

  <!-- Right side column: tilted yellow badge, bold title, yellow "تحداني" button, bot handle -->
  <g transform="translate(972 0)">
    <!-- Yellow rounded square mini-icon badge -->
    <g transform="translate(0 182) rotate(-8)">
      <rect x="-46" y="-42" width="96" height="96" rx="24" fill="#3a127a" opacity="0.5" />
      <rect x="-48" y="-48" width="96" height="96" rx="24" fill="#ffd22b" stroke="#141821" stroke-width="7" />
      ${renderBadgeIcon(gameId)}
    </g>

    <!-- Bold white Arabic game title with thick dark cartoon outline -->
    <text
      x="0"
      y="372"
      text-anchor="middle"
      direction="rtl"
      fill="#141821"
      opacity="0.45"
      font-family="Noto Kufi Arabic, Noto Sans Arabic, DejaVu Sans, sans-serif"
      font-size="${s.fontSize}"
      font-weight="900"
      transform="translate(4 6)"
    >${escapeXml(s.title)}</text>
    <text
      x="0"
      y="372"
      text-anchor="middle"
      direction="rtl"
      fill="#ffffff"
      stroke="#141821"
      stroke-width="14"
      stroke-linejoin="round"
      paint-order="stroke fill"
      font-family="Noto Kufi Arabic, Noto Sans Arabic, DejaVu Sans, sans-serif"
      font-size="${s.fontSize}"
      font-weight="900"
    >${escapeXml(s.title)}</text>

    <!-- Bright yellow rounded pill button: تحداني -->
    <g transform="translate(0 472)">
      <rect x="-130" y="-37" width="260" height="90" rx="28" fill="#141821" opacity="0.45" />
      <rect x="-132" y="-45" width="264" height="90" rx="28" fill="#ffd22b" stroke="#141821" stroke-width="7" />
      <text
        x="0"
        y="6"
        text-anchor="middle"
        direction="rtl"
        fill="#141821"
        font-family="Noto Kufi Arabic, Noto Sans Arabic, DejaVu Sans, sans-serif"
        font-size="42"
        font-weight="900"
      >تحداني</text>
    </g>

    <!-- Bot handle -->
    <text
      x="0"
      y="646"
      text-anchor="middle"
      fill="#181228"
      font-family="DejaVu Sans, Arial, sans-serif"
      font-size="28"
      font-weight="800"
    >@Lokigamessbot</text>
  </g>
</svg>`;
}

export function isValidGameCoverId(gameId) {
  return typeof gameId === "string" && Object.hasOwn(COVER_SPECS, gameId);
}

/**
 * Returns { buf, contentType } for the online game cover.
 * Uses the exact uploaded UNO cover JPEG directly for "uno", and renders matching
 * HD purple-card PNGs for every other game.
 */
export function renderGameCoverAsset(gameId) {
  if (!isValidGameCoverId(gameId)) return null;
  const cached = pngCache.get(gameId);
  if (cached) return cached;

  if (gameId === "uno" && fs.existsSync(UNO_COVER_PATH)) {
    const asset = {
      buf: fs.readFileSync(UNO_COVER_PATH),
      contentType: "image/jpeg",
    };
    pngCache.set(gameId, asset);
    return asset;
  }

  if (gameId === "memory" && fs.existsSync(MEMORY_COVER_PATH)) {
    const asset = {
      buf: fs.readFileSync(MEMORY_COVER_PATH),
      contentType: "image/png",
    };
    pngCache.set(gameId, asset);
    return asset;
  }

  const svg = buildCoverSvg(gameId);
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: 1024 },
  });
  const asset = {
    buf: Buffer.from(resvg.render().asPng()),
    contentType: "image/png",
  };
  pngCache.set(gameId, asset);
  return asset;
}

export function renderGameCoverPng(gameId) {
  return renderGameCoverAsset(gameId)?.buf || null;
}

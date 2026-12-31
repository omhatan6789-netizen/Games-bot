export interface MemoryIconDef {
  id: string;
  label: string;
  tint: string;
}

export const MEMORY_ICON_DECK: MemoryIconDef[] = [
  { id: "drumstick", label: "فخذ دجاج", tint: "#d97706" },
  { id: "umbrella", label: "مظلة", tint: "#e11d48" },
  { id: "mailbox", label: "صندوق بريد", tint: "#2563eb" },
  { id: "siren", label: "صفارة", tint: "#dc2626" },
  { id: "lamp", label: "مصباح", tint: "#ca8a04" },
  { id: "tent", label: "خيمة", tint: "#ea580c" },
  { id: "bottle", label: "زجاجة", tint: "#0284c7" },
  { id: "deer", label: "غزال", tint: "#92400e" },
  { id: "pizza", label: "بيتزا", tint: "#f59e0b" },
  { id: "burger", label: "برجر", tint: "#b45309" },
  { id: "crown", label: "تاج", tint: "#eab308" },
  { id: "rocket", label: "صاروخ", tint: "#ef4444" },
  { id: "gem", label: "جوهرة", tint: "#06b6d4" },
  { id: "guitar", label: "جيتار", tint: "#c2410c" },
  { id: "trophy", label: "كأس", tint: "#d97706" },
  // Vehicles
  { id: "school_bus", label: "باص مدرسة", tint: "#eab308" },
  { id: "bicycle", label: "سيكل", tint: "#0891b2" },
  { id: "motorcycle", label: "دراجة نارية", tint: "#dc2626" },
  { id: "car", label: "سيارة", tint: "#e11d48" },
  { id: "airplane", label: "طائرة", tint: "#0284c7" },
  { id: "train", label: "قطار", tint: "#2563eb" },
  { id: "boat", label: "قارب", tint: "#0ea5e9" },
  // Foods
  { id: "fries", label: "بطاطس", tint: "#dc2626" },
  { id: "donut", label: "دونات", tint: "#ec4899" },
  { id: "ice_cream", label: "آيس كريم", tint: "#f472b6" },
  { id: "taco", label: "تاكو", tint: "#f59e0b" },
  { id: "sushi", label: "سوشي", tint: "#f97316" },
  { id: "cake", label: "كيكة", tint: "#f43f5e" },
  { id: "watermelon", label: "بطيخ", tint: "#16a34a" },
];

export function MemoryCardIcon({ id }: { id: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className="h-[78%] w-[78%] select-none drop-shadow-[0_2px_2px_rgba(38,16,66,0.22)]"
      aria-hidden="true"
    >
      {id === "drumstick" && (
        <g transform="rotate(-14 32 32)">
          {/* White bone */}
          <path
            d="M36 39 L50 47"
            stroke="#1e1528"
            strokeWidth="11"
            strokeLinecap="round"
          />
          <path
            d="M36 39 L50 47"
            stroke="#fdf7ea"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <circle cx="52" cy="43" r="5" fill="#fdf7ea" stroke="#1e1528" strokeWidth="2.6" />
          <circle cx="49" cy="50.5" r="5" fill="#fdf7ea" stroke="#1e1528" strokeWidth="2.6" />
          <path d="M46 44 L51 47" stroke="#fdf7ea" strokeWidth="5.5" strokeLinecap="round" />
          {/* Roasted chicken meat */}
          <path
            d="M12 20 C14 10 27 8 36 15 C42 20 43 30 39 39 C37 42 33 43 29 40 C20 35 10 30 12 20 Z"
            fill="#d97724"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Deep crispy bottom shade */}
          <path
            d="M14 25 C17 31 24 35 30 39 C33 41 36 40.5 38 38 C36 37 22 30 14 25 Z"
            fill="#b45309"
          />
          {/* Glossy highlight */}
          <ellipse cx="23" cy="18" rx="6.5" ry="3.2" transform="rotate(-24 23 18)" fill="#f6b25e" />
          <circle cx="31" cy="23" r="1.8" fill="#fde68a" />
          {/* Crispy specks */}
          <circle cx="28" cy="30" r="1.4" fill="#92400e" />
          <circle cx="34" cy="29" r="1.2" fill="#92400e" />
        </g>
      )}

      {id === "umbrella" && (
        <g>
          {/* Handle */}
          <path
            d="M32 31 V51 C32 55.5 25 56 24 51"
            fill="none"
            stroke="#1e1528"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          <path
            d="M32 31 V51 C32 55.5 25 56 24 51"
            fill="none"
            stroke="#92400e"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* Canopy */}
          <path
            d="M8 32 C8 16 19 8 32 8 C45 8 56 16 56 32 Q49 27 42 32 Q37 27 32 32 Q27 27 22 32 Q15 27 8 32 Z"
            fill="#e11d48"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* White stripes */}
          <path
            d="M32 8 C25 14 22 22 22 32 Q27 27 32 32 Q37 27 42 32 C42 22 39 14 32 8 Z"
            fill="#fff7ed"
            stroke="#1e1528"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Center tip */}
          <circle cx="32" cy="7.5" r="2.8" fill="#fbbf24" stroke="#1e1528" strokeWidth="2" />
          {/* Shine */}
          <path d="M16 22 C17.5 16.5 21 13 25 11.5" stroke="#fda4af" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        </g>
      )}

      {id === "mailbox" && (
        <g>
          {/* Post */}
          <rect x="28" y="39" width="8" height="19" rx="2" fill="#92400e" stroke="#1e1528" strokeWidth="2.8" />
          {/* Body */}
          <path
            d="M11 39 V25 C11 16 18 11 27 11 H41 C49 11 54 17 54 25 V39 Z"
            fill="#2563eb"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Door end */}
          <path
            d="M11 39 V25 C11 17 16 11 23 11 C30 11 34 17 34 25 V39 Z"
            fill="#60a5fa"
            stroke="#1e1528"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Letter slot peeking */}
          <rect x="16" y="25" width="13" height="8" rx="1.5" fill="#fffbeb" stroke="#1e1528" strokeWidth="2" />
          <path d="M16.5 25.5 L22.5 30 L28.5 25.5" fill="none" stroke="#cbd5e1" strokeWidth="1.8" />
          {/* Red Flag */}
          <path d="M44 26 V10 H52 V16 H44" fill="#ef4444" stroke="#1e1528" strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="44" cy="27" r="3" fill="#fbbf24" stroke="#1e1528" strokeWidth="2" />
        </g>
      )}

      {id === "siren" && (
        <g>
          {/* Rays */}
          <path d="M32 6 V11" stroke="#fbbf24" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M14 14 L18 18" stroke="#fbbf24" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M50 14 L46 18" stroke="#fbbf24" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M8 29 H13" stroke="#fbbf24" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M51 29 H56" stroke="#fbbf24" strokeWidth="3.2" strokeLinecap="round" />
          {/* Dome */}
          <path
            d="M17 44 L20 26 C21 19 26 15 32 15 C38 15 43 19 44 26 L47 44 Z"
            fill="#ef4444"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Inner light */}
          <path d="M25 22 C26.5 19 29 18 32 18" stroke="#fecaca" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <path d="M26 30 V41" stroke="#fca5a5" strokeWidth="3.2" strokeLinecap="round" />
          {/* Base */}
          <rect x="11" y="44" width="42" height="10" rx="4" fill="#334155" stroke="#1e1528" strokeWidth="3" />
          <rect x="16" y="47" width="32" height="3" rx="1.5" fill="#64748b" />
        </g>
      )}

      {id === "lamp" && (
        <g>
          {/* Glow */}
          <polygon points="18,32 46,32 54,52 10,52" fill="#fef08a" opacity="0.55" />
          {/* Stand */}
          <rect x="29" y="31" width="6" height="20" fill="#b45309" stroke="#1e1528" strokeWidth="2.6" />
          <ellipse cx="32" cy="52" rx="14" ry="5" fill="#d97706" stroke="#1e1528" strokeWidth="2.8" />
          {/* Pull string */}
          <path d="M39 32 V40" stroke="#1e1528" strokeWidth="2" />
          <circle cx="39" cy="41.5" r="2.5" fill="#fbbf24" stroke="#1e1528" strokeWidth="1.6" />
          {/* Shade */}
          <path
            d="M20 11 H44 L51 32 H13 Z"
            fill="#facc15"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path d="M22 14 H29 L24 29 H17 Z" fill="#fef9c3" opacity="0.8" />
          <line x1="15" y1="27" x2="49" y2="27" stroke="#eab308" strokeWidth="2.5" />
        </g>
      )}

      {id === "tent" && (
        <g>
          {/* Ground */}
          <ellipse cx="32" cy="51" rx="26" ry="5" fill="#22c55e" stroke="#1e1528" strokeWidth="2.5" />
          {/* Body */}
          <path
            d="M32 10 L55 50 H9 Z"
            fill="#f97316"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Right shaded panel */}
          <path d="M32 10 L55 50 H32 Z" fill="#ea580c" stroke="#1e1528" strokeWidth="2.4" strokeLinejoin="round" />
          {/* Door */}
          <path
            d="M32 28 L42 50 H22 Z"
            fill="#1e293b"
            stroke="#1e1528"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Flaps */}
          <path d="M32 28 L24 44 L22 50" fill="none" stroke="#fde68a" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M32 28 L40 44 L42 50" fill="none" stroke="#fde68a" strokeWidth="2.6" strokeLinecap="round" />
          {/* Top poles */}
          <path d="M27 7 L32 12 L37 7" fill="none" stroke="#1e1528" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}

      {id === "bottle" && (
        <g transform="rotate(14 32 32)">
          {/* Nipple */}
          <path
            d="M27 16 V11 C27 7.5 37 7.5 37 11 V16 Z"
            fill="#f59e0b"
            stroke="#1e1528"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Collar */}
          <rect x="21" y="15" width="22" height="7" rx="3" fill="#38bdf8" stroke="#1e1528" strokeWidth="2.6" />
          {/* Bottle */}
          <rect x="19" y="22" width="26" height="33" rx="7" fill="#e0f2fe" stroke="#1e1528" strokeWidth="3" />
          {/* Milk inside */}
          <rect x="21.5" y="31" width="21" height="21.5" rx="5" fill="#ffffff" />
          {/* Measure ticks */}
          <line x1="25" y1="30" x2="31" y2="30" stroke="#0284c7" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="25" y1="37" x2="33" y2="37" stroke="#0284c7" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="25" y1="44" x2="31" y2="44" stroke="#0284c7" strokeWidth="2.2" strokeLinecap="round" />
          {/* Gloss */}
          <path d="M39 27 V47" stroke="#bae6fd" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}

      {id === "deer" && (
        <g>
          {/* Antlers */}
          <path d="M22 22 L12 10 M16 14 L18 7 M14 13 L8 14" fill="none" stroke="#78350f" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M42 22 L52 10 M48 14 L46 7 M50 13 L56 14" fill="none" stroke="#78350f" strokeWidth="3.6" strokeLinecap="round" />
          {/* Ears */}
          <ellipse cx="16" cy="27" rx="6" ry="3.5" transform="rotate(-22 16 27)" fill="#b45309" stroke="#1e1528" strokeWidth="2.4" />
          <ellipse cx="48" cy="27" rx="6" ry="3.5" transform="rotate(22 48 27)" fill="#b45309" stroke="#1e1528" strokeWidth="2.4" />
          {/* Head */}
          <path
            d="M19 25 C19 18 45 18 45 25 L43 42 C42 50 38 55 32 55 C26 55 22 50 21 42 Z"
            fill="#d97706"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Muzzle */}
          <ellipse cx="32" cy="46" rx="10" ry="7.5" fill="#fde68a" />
          {/* Eyes */}
          <circle cx="25" cy="34" r="3" fill="#1e1528" />
          <circle cx="39" cy="34" r="3" fill="#1e1528" />
          <circle cx="24" cy="33" r="1" fill="#ffffff" />
          <circle cx="38" cy="33" r="1" fill="#ffffff" />
          {/* Nose */}
          <ellipse cx="32" cy="44" rx="4.5" ry="3.2" fill="#dc2626" stroke="#1e1528" strokeWidth="2" />
          <circle cx="30.5" cy="43" r="1" fill="#fecaca" />
        </g>
      )}

      {id === "pizza" && (
        <g transform="rotate(-12 32 32)">
          {/* Crust */}
          <path
            d="M9 17 C20 9 44 9 55 17 L52 24 C42 18 22 18 12 24 Z"
            fill="#c2410c"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Cheese slice */}
          <path
            d="M12 22 C22 16 42 16 52 22 L32 56 Z"
            fill="#facc15"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Pepperoni */}
          <circle cx="26" cy="27" r="4.8" fill="#dc2626" stroke="#1e1528" strokeWidth="2" />
          <circle cx="38" cy="29" r="4.4" fill="#dc2626" stroke="#1e1528" strokeWidth="2" />
          <circle cx="31" cy="40" r="4.5" fill="#dc2626" stroke="#1e1528" strokeWidth="2" />
          {/* Herbs */}
          <circle cx="22" cy="23" r="1.4" fill="#15803d" />
          <circle cx="42" cy="23" r="1.4" fill="#15803d" />
          <circle cx="35" cy="34" r="1.3" fill="#15803d" />
        </g>
      )}

      {id === "burger" && (
        <g>
          {/* Top bun */}
          <path
            d="M10 30 C10 14 54 14 54 30 Z"
            fill="#f59e0b"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <ellipse cx="22" cy="20" rx="2.2" ry="1.2" transform="rotate(-20 22 20)" fill="#fef3c7" />
          <ellipse cx="32" cy="18" rx="2.2" ry="1.2" fill="#fef3c7" />
          <ellipse cx="42" cy="21" rx="2.2" ry="1.2" transform="rotate(20 42 21)" fill="#fef3c7" />
          {/* Lettuce */}
          <path
            d="M8 32 Q14 27 20 32 Q26 27 32 32 Q38 27 44 32 Q50 27 56 32 Q50 37 44 35 Q38 38 32 35 Q26 38 20 35 Q14 37 8 32 Z"
            fill="#22c55e"
            stroke="#1e1528"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Cheese */}
          <path d="M12 35 H52 L48 41 L42 38 L32 43 L22 38 L12 38 Z" fill="#facc15" stroke="#1e1528" strokeWidth="2.2" strokeLinejoin="round" />
          {/* Patty */}
          <rect x="10" y="38" width="44" height="8" rx="4" fill="#7c2d12" stroke="#1e1528" strokeWidth="2.6" />
          {/* Bottom bun */}
          <path
            d="M11 46 H53 C53 52 48 54 42 54 H22 C16 54 11 52 11 46 Z"
            fill="#d97706"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
        </g>
      )}

      {id === "crown" && (
        <g>
          <path
            d="M9 46 L7 20 L21 31 L32 12 L43 31 L57 20 L55 46 Z"
            fill="#facc15"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <rect x="9" y="45" width="46" height="8" rx="3" fill="#eab308" stroke="#1e1528" strokeWidth="3" />
          {/* Jewels */}
          <circle cx="32" cy="36" r="4.5" fill="#e11d48" stroke="#1e1528" strokeWidth="2.2" />
          <circle cx="19" cy="39" r="3" fill="#0ea5e9" stroke="#1e1528" strokeWidth="2" />
          <circle cx="45" cy="39" r="3" fill="#22c55e" stroke="#1e1528" strokeWidth="2" />
          {/* Tips */}
          <circle cx="7" cy="19" r="3.4" fill="#fde047" stroke="#1e1528" strokeWidth="2.2" />
          <circle cx="32" cy="11" r="4" fill="#fde047" stroke="#1e1528" strokeWidth="2.2" />
          <circle cx="57" cy="19" r="3.4" fill="#fde047" stroke="#1e1528" strokeWidth="2.2" />
        </g>
      )}

      {id === "rocket" && (
        <g transform="rotate(38 32 32)">
          {/* Flame */}
          <path d="M26 48 Q32 63 38 48 Z" fill="#f97316" stroke="#1e1528" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M29 48 Q32 56 35 48 Z" fill="#fde047" />
          {/* Fins */}
          <path d="M22 36 L12 46 L23 46 Z" fill="#e11d48" stroke="#1e1528" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M42 36 L52 46 L41 46 Z" fill="#e11d48" stroke="#1e1528" strokeWidth="2.6" strokeLinejoin="round" />
          {/* Body */}
          <path
            d="M32 7 C43 16 44 33 41 46 H23 C20 33 21 16 32 7 Z"
            fill="#f8fafc"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Nose */}
          <path d="M32 7 C37 12 40 17 41 22 H23 C24 17 27 12 32 7 Z" fill="#e11d48" stroke="#1e1528" strokeWidth="2.6" />
          {/* Window */}
          <circle cx="32" cy="31" r="6" fill="#38bdf8" stroke="#1e1528" strokeWidth="2.6" />
          <circle cx="30" cy="29" r="2" fill="#e0f2fe" />
        </g>
      )}

      {id === "gem" && (
        <g>
          <polygon
            points="18,12 46,12 56,26 32,55 8,26"
            fill="#06b6d4"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <polygon points="18,12 32,12 24,26 8,26" fill="#67e8f9" />
          <polygon points="32,12 46,12 40,26 24,26" fill="#cffafe" />
          <polygon points="46,12 56,26 40,26" fill="#22d3ee" />
          <polygon points="24,26 40,26 32,55" fill="#0891b2" />
          <polyline points="8,26 56,26" fill="none" stroke="#1e1528" strokeWidth="2.2" />
          <polyline points="24,26 32,55 40,26" fill="none" stroke="#1e1528" strokeWidth="2.2" />
          <polyline points="18,12 24,26 32,12 40,26 46,12" fill="none" stroke="#1e1528" strokeWidth="2" />
        </g>
      )}

      {id === "guitar" && (
        <g transform="rotate(-38 32 32)">
          {/* Neck */}
          <rect x="28.5" y="7" width="7" height="26" rx="1.5" fill="#78350f" stroke="#1e1528" strokeWidth="2.4" />
          {/* Headstock */}
          <rect x="27" y="4" width="10" height="7" rx="2" fill="#451a03" stroke="#1e1528" strokeWidth="2.4" />
          {/* Body */}
          <path
            d="M24 27 C17 28 17 36 22 39 C15 43 16 57 32 57 C48 57 49 43 42 39 C47 36 47 28 40 27 Z"
            fill="#d97706"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Soundhole */}
          <circle cx="32" cy="42" r="6" fill="#451a03" stroke="#fde68a" strokeWidth="2.2" />
          {/* Bridge */}
          <rect x="25" y="50" width="14" height="3.5" rx="1.5" fill="#1e1528" />
          {/* Strings */}
          <line x1="30.5" y1="10" x2="30.5" y2="50" stroke="#fef3c7" strokeWidth="1.2" />
          <line x1="33.5" y1="10" x2="33.5" y2="50" stroke="#fef3c7" strokeWidth="1.2" />
        </g>
      )}

      {id === "trophy" && (
        <g>
          {/* Handles */}
          <path d="M18 17 H10 C9 29 14 34 21 34" fill="none" stroke="#1e1528" strokeWidth="6" strokeLinecap="round" />
          <path d="M18 17 H10 C9 29 14 34 21 34" fill="none" stroke="#facc15" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M46 17 H54 C55 29 50 34 43 34" fill="none" stroke="#1e1528" strokeWidth="6" strokeLinecap="round" />
          <path d="M46 17 H54 C55 29 50 34 43 34" fill="none" stroke="#facc15" strokeWidth="2.8" strokeLinecap="round" />
          {/* Cup */}
          <path
            d="M17 12 H47 V25 C47 36 40 41 32 41 C24 41 17 36 17 25 Z"
            fill="#facc15"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path d="M22 16 V26 C22 30 24 33 27 35" stroke="#fef9c3" strokeWidth="3" strokeLinecap="round" fill="none" />
          {/* Stem & base */}
          <rect x="28" y="40" width="8" height="8" fill="#eab308" stroke="#1e1528" strokeWidth="2.6" />
          <rect x="20" y="48" width="24" height="8" rx="3" fill="#92400e" stroke="#1e1528" strokeWidth="2.8" />
          {/* Star */}
          <polygon points="32,19 34,24 39,24.5 35,28 36,33 32,30 28,33 29,28 25,24.5 30,24" fill="#fffbeb" />
        </g>
      )}

      {id === "school_bus" && (
        <g>
          {/* Main yellow bus body */}
          <path
            d="M7 42 V24 C7 18.5 11 16 17 16 H48 C53.5 16 57 20 57 26 V42 Z"
            fill="#facc15"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Black roof stripe */}
          <rect x="7.5" y="19" width="49" height="4" fill="#eab308" />
          {/* Windows */}
          <rect x="11" y="23" width="9" height="10" rx="2" fill="#bae6fd" stroke="#1e1528" strokeWidth="2.2" />
          <rect x="23" y="23" width="9" height="10" rx="2" fill="#bae6fd" stroke="#1e1528" strokeWidth="2.2" />
          <rect x="35" y="23" width="9" height="10" rx="2" fill="#bae6fd" stroke="#1e1528" strokeWidth="2.2" />
          {/* Front windshield */}
          <path d="M47 23 H53.5 C55 23 56 24.5 56 26 V33 H47 Z" fill="#bae6fd" stroke="#1e1528" strokeWidth="2.2" strokeLinejoin="round" />
          {/* Window shines */}
          <line x1="13" y1="25" x2="17" y2="30" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="25" y1="25" x2="29" y2="30" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="37" y1="25" x2="41" y2="30" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
          {/* Black side stripe */}
          <rect x="7" y="36" width="50" height="4.5" fill="#1e1528" />
          {/* Bumper & headlight */}
          <rect x="5" y="40" width="54" height="5" rx="2" fill="#334155" stroke="#1e1528" strokeWidth="2.4" />
          <circle cx="55" cy="38" r="2.6" fill="#fef08a" stroke="#1e1528" strokeWidth="1.6" />
          <circle cx="9" cy="38" r="2.4" fill="#ef4444" stroke="#1e1528" strokeWidth="1.5" />
          {/* Wheels */}
          <circle cx="19" cy="46" r="7" fill="#334155" stroke="#1e1528" strokeWidth="2.8" />
          <circle cx="19" cy="46" r="2.8" fill="#cbd5e1" />
          <circle cx="45" cy="46" r="7" fill="#334155" stroke="#1e1528" strokeWidth="2.8" />
          <circle cx="45" cy="46" r="2.8" fill="#cbd5e1" />
        </g>
      )}

      {id === "bicycle" && (
        <g>
          {/* Wheels */}
          <circle cx="15" cy="41" r="10.5" fill="#f1f5f9" stroke="#1e1528" strokeWidth="3.2" />
          <circle cx="15" cy="41" r="6.5" fill="none" stroke="#94a3b8" strokeWidth="1.8" strokeDasharray="2 3" />
          <circle cx="49" cy="41" r="10.5" fill="#f1f5f9" stroke="#1e1528" strokeWidth="3.2" />
          <circle cx="49" cy="41" r="6.5" fill="none" stroke="#94a3b8" strokeWidth="1.8" strokeDasharray="2 3" />
          {/* Frame */}
          <path
            d="M15 41 L28 41 L40 24 L23 24 Z"
            fill="none"
            stroke="#1e1528"
            strokeWidth="6.5"
            strokeLinejoin="round"
          />
          <path
            d="M15 41 L28 41 L40 24 L23 24 Z"
            fill="none"
            stroke="#06b6d4"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Fork & handlebar */}
          <path d="M49 41 L39 17 H46" fill="none" stroke="#1e1528" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M49 41 L39 17 H46" fill="none" stroke="#06b6d4" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="44" y1="17" x2="49" y2="17" stroke="#ef4444" strokeWidth="4" strokeLinecap="round" />
          {/* Seat */}
          <path d="M28 41 L22 20" stroke="#1e1528" strokeWidth="5.2" strokeLinecap="round" />
          <path d="M17 19 H27" stroke="#1e1528" strokeWidth="5" strokeLinecap="round" />
          <path d="M17 19 H27" stroke="#ef4444" strokeWidth="2.4" strokeLinecap="round" />
          {/* Hubs & pedal */}
          <circle cx="15" cy="41" r="2.6" fill="#1e1528" />
          <circle cx="49" cy="41" r="2.6" fill="#1e1528" />
          <circle cx="28" cy="41" r="3.6" fill="#fbbf24" stroke="#1e1528" strokeWidth="2" />
        </g>
      )}

      {id === "motorcycle" && (
        <g>
          {/* Exhaust pipe */}
          <path d="M12 40 H28" stroke="#1e1528" strokeWidth="6" strokeLinecap="round" />
          <path d="M12 40 H28" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
          {/* Wheels */}
          <circle cx="15" cy="42" r="9.5" fill="#1e293b" stroke="#1e1528" strokeWidth="2.8" />
          <circle cx="15" cy="42" r="4" fill="#94a3b8" stroke="#1e1528" strokeWidth="1.8" />
          <circle cx="49" cy="42" r="9.5" fill="#1e293b" stroke="#1e1528" strokeWidth="2.8" />
          <circle cx="49" cy="42" r="4" fill="#94a3b8" stroke="#1e1528" strokeWidth="1.8" />
          {/* Body */}
          <path
            d="M11 33 L24 27 H35 L42 20 L48 27 L41 39 H23 Z"
            fill="#ef4444"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Seat */}
          <path d="M15 29 Q23 25 31 28" stroke="#1e1528" strokeWidth="6" strokeLinecap="round" />
          {/* Fork & headlight */}
          <path d="M49 42 L42 20" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
          <path d="M38 18 L45 15" stroke="#1e1528" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="49" cy="24" r="3.8" fill="#fef08a" stroke="#1e1528" strokeWidth="2" />
          {/* Tank highlight */}
          <ellipse cx="34" cy="30" rx="5" ry="2.2" transform="rotate(-15 34 30)" fill="#fca5a5" />
        </g>
      )}

      {id === "car" && (
        <g>
          {/* Upper cabin */}
          <path
            d="M15 31 L21 17 C22.5 14 25 13 29 13 H39 C43 13 45.5 15 47 18 L51 31 Z"
            fill="#e11d48"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Windows */}
          <path d="M20 29 L24 19 H32 V29 Z" fill="#bae6fd" stroke="#1e1528" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M35 19 H43 L46 29 H35 Z" fill="#bae6fd" stroke="#1e1528" strokeWidth="2.2" strokeLinejoin="round" />
          <line x1="25" y1="21" x2="29" y2="27" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
          {/* Lower body */}
          <path
            d="M7 36 C7 31 11 29 16 29 H50 C55 29 58 32 58 37 V43 H7 Z"
            fill="#f43f5e"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Headlight & taillight */}
          <rect x="52" y="34" width="5.5" height="5" rx="2" fill="#fef08a" stroke="#1e1528" strokeWidth="1.8" />
          <rect x="6.5" y="34" width="4.5" height="5" rx="1.5" fill="#fb7185" stroke="#1e1528" strokeWidth="1.6" />
          {/* Wheels */}
          <circle cx="19" cy="44" r="7.5" fill="#334155" stroke="#1e1528" strokeWidth="2.8" />
          <circle cx="19" cy="44" r="3" fill="#e2e8f0" />
          <circle cx="46" cy="44" r="7.5" fill="#334155" stroke="#1e1528" strokeWidth="2.8" />
          <circle cx="46" cy="44" r="3" fill="#e2e8f0" />
        </g>
      )}

      {id === "airplane" && (
        <g transform="rotate(-18 32 32)">
          {/* Wings */}
          <path d="M27 29 L18 11 L26 11 L39 29 Z" fill="#38bdf8" stroke="#1e1528" strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M27 36 L18 53 L26 53 L39 36 Z" fill="#0284c7" stroke="#1e1528" strokeWidth="2.8" strokeLinejoin="round" />
          {/* Tail fins */}
          <path d="M12 29 L7 21 H14 L18 29 Z" fill="#ef4444" stroke="#1e1528" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M12 36 L7 43 H14 L18 36 Z" fill="#dc2626" stroke="#1e1528" strokeWidth="2.4" strokeLinejoin="round" />
          {/* Fuselage */}
          <path
            d="M10 32.5 C10 27 17 25 26 25 H46 C53 25 58 29 58 32.5 C58 36 53 40 46 40 H26 C17 40 10 38 10 32.5 Z"
            fill="#f8fafc"
            stroke="#1e1528"
            strokeWidth="3"
          />
          {/* Cockpit & windows */}
          <path d="M47 26.5 C51 27 54 29 55 32.5 H47 Z" fill="#38bdf8" stroke="#1e1528" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="24" cy="32.5" r="2.2" fill="#0ea5e9" />
          <circle cx="31" cy="32.5" r="2.2" fill="#0ea5e9" />
          <circle cx="38" cy="32.5" r="2.2" fill="#0ea5e9" />
        </g>
      )}

      {id === "train" && (
        <g>
          {/* Smoke puffs */}
          <circle cx="46" cy="12" r="4" fill="#e2e8f0" stroke="#1e1528" strokeWidth="2" />
          <circle cx="39" cy="8.5" r="3.2" fill="#f1f5f9" stroke="#1e1528" strokeWidth="1.8" />
          {/* Chimney */}
          <path d="M43 26 L41 16 H51 L49 26 Z" fill="#ef4444" stroke="#1e1528" strokeWidth="2.6" strokeLinejoin="round" />
          {/* Cab */}
          <rect x="9" y="16" width="21" height="27" rx="3" fill="#2563eb" stroke="#1e1528" strokeWidth="3" />
          <rect x="7" y="13" width="25" height="5" rx="2" fill="#ef4444" stroke="#1e1528" strokeWidth="2.6" />
          <rect x="13" y="21" width="12" height="10" rx="2" fill="#bae6fd" stroke="#1e1528" strokeWidth="2.2" />
          {/* Boiler */}
          <path d="M30 24 H49 C53 24 55 27 55 33 V43 H30 Z" fill="#3b82f6" stroke="#1e1528" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="52" cy="33" r="3" fill="#fef08a" stroke="#1e1528" strokeWidth="1.8" />
          {/* Cowcatcher */}
          <polygon points="52,43 59,49 52,49" fill="#facc15" stroke="#1e1528" strokeWidth="2.2" strokeLinejoin="round" />
          {/* Wheels */}
          <circle cx="17" cy="46" r="7" fill="#ef4444" stroke="#1e1528" strokeWidth="2.8" />
          <circle cx="17" cy="46" r="2.6" fill="#fef08a" />
          <circle cx="33" cy="47" r="6" fill="#ef4444" stroke="#1e1528" strokeWidth="2.8" />
          <circle cx="33" cy="47" r="2" fill="#fef08a" />
          <circle cx="46" cy="47" r="6" fill="#ef4444" stroke="#1e1528" strokeWidth="2.8" />
          <circle cx="46" cy="47" r="2" fill="#fef08a" />
        </g>
      )}

      {id === "boat" && (
        <g>
          {/* Mast */}
          <line x1="32" y1="9" x2="32" y2="39" stroke="#1e1528" strokeWidth="3.5" strokeLinecap="round" />
          {/* Main sail */}
          <path d="M32 10 L51 34 H32 Z" fill="#f8fafc" stroke="#1e1528" strokeWidth="2.8" strokeLinejoin="round" />
          {/* Red jib sail */}
          <path d="M30 15 L14 34 H30 Z" fill="#ef4444" stroke="#1e1528" strokeWidth="2.8" strokeLinejoin="round" />
          {/* Hull */}
          <path
            d="M8 38 H56 L49 50 H15 Z"
            fill="#92400e"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <rect x="13" y="41" width="38" height="3.2" rx="1.5" fill="#d97706" />
          {/* Water wave */}
          <path
            d="M6 52 Q14 47 22 52 T38 52 T58 52"
            fill="none"
            stroke="#0ea5e9"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
        </g>
      )}

      {id === "fries" && (
        <g>
          {/* Golden fries sticking out */}
          <rect x="17" y="12" width="6.5" height="24" rx="2" transform="rotate(-12 17 12)" fill="#facc15" stroke="#1e1528" strokeWidth="2.4" />
          <rect x="24" y="8" width="6.5" height="26" rx="2" transform="rotate(-4 24 8)" fill="#fde047" stroke="#1e1528" strokeWidth="2.4" />
          <rect x="32" y="9" width="6.5" height="26" rx="2" transform="rotate(4 32 9)" fill="#facc15" stroke="#1e1528" strokeWidth="2.4" />
          <rect x="40" y="13" width="6.5" height="24" rx="2" transform="rotate(11 40 13)" fill="#fde047" stroke="#1e1528" strokeWidth="2.4" />
          <rect x="28" y="14" width="6.5" height="22" rx="2" fill="#fbbf24" stroke="#1e1528" strokeWidth="2.2" />
          {/* Red carton */}
          <path
            d="M12 26 Q32 34 52 26 L47 54 C46.5 56 44 57 41 57 H23 C20 57 17.5 56 17 54 Z"
            fill="#dc2626"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Gold arch */}
          <path d="M23 49 V39 C23 36 27 36 27 39 V49 M37 49 V39 C37 36 41 36 41 39 V49" fill="none" stroke="#facc15" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="32" cy="43" r="4" fill="#facc15" stroke="#1e1528" strokeWidth="1.6" />
        </g>
      )}

      {id === "donut" && (
        <g>
          {/* Dough base */}
          <circle cx="32" cy="32" r="22" fill="#d97706" stroke="#1e1528" strokeWidth="3" />
          {/* Strawberry frosting */}
          <path
            d="M11 32 C11 19 20 10 32 10 C44 10 53 19 53 32 C51 35 47 34 45 31 C42 36 38 35 36 31 C33 36 29 36 26 31 C22 36 16 37 11 32 Z"
            fill="#ec4899"
            stroke="#1e1528"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Center hole */}
          <circle cx="32" cy="31" r="8" fill="#ffffff" stroke="#1e1528" strokeWidth="3" />
          {/* Colorful sprinkles */}
          <rect x="20" y="18" width="5.5" height="2.4" rx="1.2" transform="rotate(-25 20 18)" fill="#fde047" />
          <rect x="33" y="15" width="5.5" height="2.4" rx="1.2" transform="rotate(15 33 15)" fill="#38bdf8" />
          <rect x="42" y="21" width="5.5" height="2.4" rx="1.2" transform="rotate(42 42 21)" fill="#4ade80" />
          <rect x="16" y="27" width="5" height="2.4" rx="1.2" transform="rotate(18 16 27)" fill="#ffffff" />
          <rect x="44" y="29" width="5" height="2.4" rx="1.2" transform="rotate(-20 44 29)" fill="#fde047" />
        </g>
      )}

      {id === "ice_cream" && (
        <g>
          {/* Waffle cone */}
          <path
            d="M21 31 H43 L32 57 Z"
            fill="#d97706"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <line x1="25" y1="36" x2="36" y2="48" stroke="#92400e" strokeWidth="2" />
          <line x1="39" y1="36" x2="28" y2="48" stroke="#92400e" strokeWidth="2" />
          <line x1="27" y1="43" x2="37" y2="43" stroke="#92400e" strokeWidth="1.8" />
          {/* Mint lower scoop */}
          <circle cx="25" cy="27" r="9.5" fill="#6ee7b7" stroke="#1e1528" strokeWidth="2.8" />
          <circle cx="39" cy="27" r="9.5" fill="#fde68a" stroke="#1e1528" strokeWidth="2.8" />
          {/* Pink top scoop */}
          <circle cx="32" cy="19" r="10.5" fill="#f472b6" stroke="#1e1528" strokeWidth="2.8" />
          <ellipse cx="28" cy="15" rx="3.2" ry="1.8" transform="rotate(-28 28 15)" fill="#fbcfe8" />
          {/* Cherry */}
          <circle cx="33" cy="8.5" r="4" fill="#ef4444" stroke="#1e1528" strokeWidth="2.2" />
          <circle cx="31.8" cy="7.3" r="1.2" fill="#fecaca" />
        </g>
      )}

      {id === "taco" && (
        <g>
          {/* Filling */}
          <ellipse cx="32" cy="27" rx="22" ry="10" fill="#7c2d12" stroke="#1e1528" strokeWidth="2.6" />
          {/* Lettuce waves */}
          <path d="M12 27 Q17 18 22 25 Q27 16 32 24 Q37 16 42 25 Q47 18 52 27" fill="#22c55e" stroke="#1e1528" strokeWidth="2.6" strokeLinejoin="round" />
          {/* Tomatoes */}
          <circle cx="23" cy="25" r="3.8" fill="#ef4444" stroke="#1e1528" strokeWidth="1.8" />
          <circle cx="40" cy="25" r="3.8" fill="#ef4444" stroke="#1e1528" strokeWidth="1.8" />
          {/* Crunchy yellow taco shell */}
          <path
            d="M8 44 C8 28 19 20 32 20 C45 20 56 28 56 44 Z"
            fill="#facc15"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path d="M8 44 H56" stroke="#b45309" strokeWidth="2.6" />
          {/* Crispy shell specks */}
          <circle cx="22" cy="34" r="1.8" fill="#ca8a04" />
          <circle cx="33" cy="30" r="1.6" fill="#ca8a04" />
          <circle cx="42" cy="36" r="1.8" fill="#ca8a04" />
          <circle cx="29" cy="39" r="1.5" fill="#ca8a04" />
        </g>
      )}

      {id === "sushi" && (
        <g transform="rotate(-8 32 32)">
          {/* Rice bed */}
          <rect x="11" y="29" width="42" height="19" rx="9" fill="#f8fafc" stroke="#1e1528" strokeWidth="3" />
          {/* Salmon slab */}
          <path
            d="M8 29 C8 20 18 16 32 16 C46 16 56 20 56 29 C56 33 49 34 42 33 H22 C15 34 8 33 8 29 Z"
            fill="#fb923c"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* White salmon stripes */}
          <path d="M18 19 L22 32" stroke="#ffedd5" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M29 17 L33 32" stroke="#ffedd5" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M40 18 L43 32" stroke="#ffedd5" strokeWidth="2.6" strokeLinecap="round" />
          {/* Nori band */}
          <rect x="26" y="16" width="12" height="33" rx="2" fill="#1e293b" stroke="#1e1528" strokeWidth="2.4" />
        </g>
      )}

      {id === "cake" && (
        <g>
          {/* Candle */}
          <rect x="29" y="12" width="6" height="13" rx="1.5" fill="#38bdf8" stroke="#1e1528" strokeWidth="2.2" />
          <path d="M32 4 Q37 9 32 13 Q27 9 32 4 Z" fill="#f97316" stroke="#1e1528" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="32" cy="9.5" r="1.5" fill="#fef08a" />
          {/* Sponge base */}
          <rect x="11" y="26" width="42" height="26" rx="5" fill="#fde68a" stroke="#1e1528" strokeWidth="3" />
          {/* Pink frosting top with drips */}
          <path
            d="M11 31 V26 C11 23.5 13.5 22 16 22 H48 C50.5 22 53 23.5 53 26 V31 Q49 38 45 31 Q40 39 36 31 Q32 39 28 31 Q23 38 19 31 Q15 37 11 31 Z"
            fill="#f43f5e"
            stroke="#1e1528"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          {/* Middle cream filling */}
          <line x1="12" y1="44" x2="52" y2="44" stroke="#f9a8d4" strokeWidth="4" />
          {/* Plate */}
          <rect x="7" y="51" width="50" height="5" rx="2.5" fill="#e2e8f0" stroke="#1e1528" strokeWidth="2.4" />
        </g>
      )}

      {id === "watermelon" && (
        <g transform="rotate(-14 32 32)">
          {/* Green outer rind */}
          <path
            d="M8 26 C8 43 19 54 32 54 C45 54 56 43 56 26 Z"
            fill="#16a34a"
            stroke="#1e1528"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Pale inner rind */}
          <path
            d="M12 26 C12 40 21 49 32 49 C43 49 52 40 52 26 Z"
            fill="#dcfce7"
          />
          {/* Juicy red flesh */}
          <path
            d="M14 26 C14 38.5 22 46 32 46 C42 46 50 38.5 50 26 Z"
            fill="#f43f5e"
            stroke="#1e1528"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Seeds */}
          <ellipse cx="23" cy="34" rx="1.8" ry="3" transform="rotate(-18 23 34)" fill="#1e1528" />
          <ellipse cx="32" cy="38" rx="1.8" ry="3" fill="#1e1528" />
          <ellipse cx="41" cy="34" rx="1.8" ry="3" transform="rotate(18 41 34)" fill="#1e1528" />
          <ellipse cx="28" cy="30" rx="1.5" ry="2.6" transform="rotate(-10 28 30)" fill="#1e1528" />
          <ellipse cx="36" cy="30" rx="1.5" ry="2.6" transform="rotate(10 36 30)" fill="#1e1528" />
        </g>
      )}
    </svg>
  );
}

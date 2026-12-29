import type { ReactNode } from "react";

interface FindSymbolIconProps {
  id: string;
  className?: string;
}

/**
 * Hand-crafted bold flat-3D vector icons designed specifically for warm wooden
 * discs in FindOddGame (crocodile, shark, lion, eagle, crown, sword, etc.).
 */
export function FindSymbolIcon({ id, className = "h-8 w-8" }: FindSymbolIconProps) {
  let content: ReactNode = null;

  switch (id) {
    case "croc":
      content = (
        <g>
          {/* Tail & body */}
          <path d="M8 38c3-7 9-12 20-12 9 0 18 2 28 7l2 6c-7 2-17 3-28 3-11 0-19-1-22-4Z" fill="#2f8543" stroke="#143a1d" strokeWidth="2.5" strokeLinejoin="round" />
          {/* Dorsal ridges */}
          <path d="M22 26l3-5 4 4 4-5 4 4 4-4 3 5" fill="#46ab5a" stroke="#143a1d" strokeWidth="2" strokeLinejoin="round" />
          {/* Snout open jaw */}
          <path d="M40 27c8-1 16 1 20 5l-16 4" fill="#3da052" stroke="#143a1d" strokeWidth="2.5" strokeLinejoin="round" />
          {/* White teeth */}
          <path d="M46 33l2 3 2-3 2 3 2-3 2 2" fill="none" stroke="#fff7e2" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Yellow glowing eye */}
          <circle cx="42" cy="24" r="4.2" fill="#f7d147" stroke="#143a1d" strokeWidth="2" />
          <ellipse cx="42.8" cy="24" rx="1.3" ry="2.6" fill="#141414" />
          {/* Belly highlight */}
          <path d="M16 39c6 1 18 1 26 0" stroke="#9be28d" strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
          {/* Legs */}
          <path d="M22 40l-4 7M38 40l3 7" stroke="#246834" strokeWidth="4.5" strokeLinecap="round" />
        </g>
      );
      break;
    case "lion":
      content = (
        <g>
          {/* Mane */}
          <path d="M32 6l7 6 9-1 2 9 8 5-4 8 4 8-8 5-2 9-9-1-7 6-7-6-9 1-2-9-8-5 4-8-4-8 8-5 2-9 9 1 7-6Z" fill="#a84915" stroke="#421a06" strokeWidth="2.4" strokeLinejoin="round" />
          {/* Face */}
          <circle cx="32" cy="33" r="15" fill="#f2b24c" stroke="#421a06" strokeWidth="2.4" />
          {/* Ears */}
          <circle cx="20" cy="21" r="4.5" fill="#f2b24c" stroke="#421a06" strokeWidth="2.2" />
          <circle cx="44" cy="21" r="4.5" fill="#f2b24c" stroke="#421a06" strokeWidth="2.2" />
          {/* Eyes */}
          <circle cx="26" cy="30" r="2.7" fill="#231208" />
          <circle cx="38" cy="30" r="2.7" fill="#231208" />
          <circle cx="27" cy="29" r="0.9" fill="#fff" />
          <circle cx="39" cy="29" r="0.9" fill="#fff" />
          {/* Muzzle & nose */}
          <ellipse cx="32" cy="38" rx="7" ry="5.5" fill="#fde3b0" />
          <path d="M28 36h8l-4 4.5-4-4.5Z" fill="#421a06" />
          <path d="M28 42q4 3 8 0" fill="none" stroke="#421a06" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
      break;
    case "shark":
      content = (
        <g>
          {/* Dorsal fin */}
          <path d="M28 24l6-14 8 15" fill="#4787b8" stroke="#16324a" strokeWidth="2.5" strokeLinejoin="round" />
          {/* Tail */}
          <path d="M16 32L7 22l2 10-2 11 9-9" fill="#3a76a6" stroke="#16324a" strokeWidth="2.4" strokeLinejoin="round" />
          {/* Body */}
          <path d="M15 32c6-9 20-12 36-6 4 2 7 5 7 7s-5 6-14 8c-12 2-23-1-29-9Z" fill="#5da4d6" stroke="#16324a" strokeWidth="2.5" strokeLinejoin="round" />
          {/* White belly */}
          <path d="M20 35c7 6 21 7 32 2l4-3c-9 1-24 2-36 1Z" fill="#eef6fc" />
          {/* Gills */}
          <path d="M35 30v6M38.5 30v5.5M42 30.5v5" stroke="#16324a" strokeWidth="1.8" strokeLinecap="round" />
          {/* Angry eye */}
          <circle cx="48" cy="29" r="2.2" fill="#0d1e2c" />
          <path d="M45.5 26.8l5 1.8" stroke="#0d1e2c" strokeWidth="2" strokeLinecap="round" />
          {/* Teeth */}
          <path d="M45 36.5l2.5 2.5 2-2.5 2.5 2.5 2-2.5" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
      break;
    case "eagle":
      content = (
        <g>
          {/* Wings */}
          <path d="M32 34L6 18l4 10-5 2 8 8-3 4 14 2 8-10Z" fill="#704224" stroke="#2a1509" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M32 34l26-16-4 10 5 2-8 8 3 4-14 2-8-10Z" fill="#704224" stroke="#2a1509" strokeWidth="2.4" strokeLinejoin="round" />
          {/* White head */}
          <path d="M22 25c0-8 4.5-14 10-14s10 6 10 14l-5 12H27L22 25Z" fill="#fbf5e8" stroke="#2a1509" strokeWidth="2.4" strokeLinejoin="round" />
          {/* Gold beak */}
          <path d="M28 24l4-2 4 2-4 9-4-9Z" fill="#f7b928" stroke="#2a1509" strokeWidth="2.1" strokeLinejoin="round" />
          {/* Sharp eyes */}
          <circle cx="27" cy="20" r="2" fill="#1d120a" />
          <circle cx="37" cy="20" r="2" fill="#1d120a" />
        </g>
      );
      break;
    case "crown":
      content = (
        <g>
          <path d="M8 46L12 18l12 12 8-18 8 18 12-12 4 28H8Z" fill="#f5bd42" stroke="#5a3605" strokeWidth="2.6" strokeLinejoin="round" />
          <rect x="8" y="44" width="48" height="8" rx="3" fill="#d9911e" stroke="#5a3605" strokeWidth="2.4" />
          <circle cx="32" cy="36" r="4" fill="#e63946" stroke="#fff" strokeWidth="1.5" />
          <circle cx="19" cy="38" r="3" fill="#38bdf8" stroke="#fff" strokeWidth="1.2" />
          <circle cx="45" cy="38" r="3" fill="#22c55e" stroke="#fff" strokeWidth="1.2" />
          <circle cx="12" cy="17" r="3" fill="#ffe794" stroke="#5a3605" strokeWidth="2" />
          <circle cx="32" cy="11" r="3.4" fill="#ffe794" stroke="#5a3605" strokeWidth="2" />
          <circle cx="52" cy="17" r="3" fill="#ffe794" stroke="#5a3605" strokeWidth="2" />
        </g>
      );
      break;
    case "sword":
      content = (
        <g>
          <path d="M49 9l6 6-26 26-8 2 2-8L49 9Z" fill="#dce7f2" stroke="#243447" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M49 12L26 35" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M16 32l16 16-4 4-16-16 4-4Z" fill="#e3a734" stroke="#4c2f05" strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M20 44L10 54" stroke="#7d4a22" strokeWidth="6" strokeLinecap="round" />
          <circle cx="10" cy="54" r="3.5" fill="#e3a734" stroke="#4c2f05" strokeWidth="2" />
        </g>
      );
      break;
    case "diamond":
      content = (
        <g>
          <path d="M18 14h28l12 16-26 24L6 30l12-16Z" fill="#29b6f6" stroke="#0d476c" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M18 14l14 16 14-16M6 30h52M32 30v24" stroke="#d5f3ff" strokeWidth="2.2" strokeLinejoin="round" opacity="0.88" />
          <path d="M18 14l6 16 8 24-26-24 12-16Z" fill="#7be0ff" opacity="0.4" />
        </g>
      );
      break;
    case "shield":
      content = (
        <g>
          <path d="M32 6l21 8v15c0 14-9 24-21 29C20 53 11 43 11 29V14l21-8Z" fill="#c93a32" stroke="#3c110d" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M32 12l15 5.5v11.5c0 10-6 18-15 22-9-4-15-12-15-22V17.5L32 12Z" fill="#e8b85b" stroke="#5a3808" strokeWidth="2" />
          <path d="M32 12v39M17 27h30" stroke="#c93a32" strokeWidth="4.5" />
        </g>
      );
      break;
    case "rocket":
      content = (
        <g>
          <path d="M22 44l-8 8 10-2M42 44l8 8-10-2" fill="#e63946" stroke="#3f0d12" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M32 7c10 9 13 21 11 36H21C19 28 22 16 32 7Z" fill="#f5f5f5" stroke="#22303c" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M32 7c4 4 7 9 8.5 14h-17C25 16 28 11 32 7Z" fill="#e63946" />
          <circle cx="32" cy="29" r="5.5" fill="#38bdf8" stroke="#1e3a5f" strokeWidth="2.2" />
          <path d="M26 43l6 14 6-14" fill="#fbbf24" stroke="#b45309" strokeWidth="2" strokeLinejoin="round" />
        </g>
      );
      break;
    case "flame":
      content = (
        <g>
          <path d="M32 6c3 11 18 17 18 31 0 11-8 19-18 19S14 48 14 37c0-9 5-16 10-21 1 6 3 8 4 8 0-8 2-14 4-18Z" fill="#ff5722" stroke="#4f1403" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M32 23c3 6 10 9 10 17 0 6-4.5 11-10 11s-10-5-10-11c0-6 4-10 10-17Z" fill="#ffca28" />
          <path d="M32 34c2 3 5 5 5 9a5 5 0 0 1-10 0c0-4 3-6 5-9Z" fill="#fff8c4" />
        </g>
      );
      break;
    case "lightning":
      content = (
        <g>
          <path d="M36 6L12 35h16l-4 23 28-31H35l1-21Z" fill="#ffe03d" stroke="#5b4100" strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M34 12L19 32h11l-2 15" fill="none" stroke="#fff9c4" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
      break;
    case "skull":
      content = (
        <g>
          <path d="M16 30c0-11 7-19 16-19s16 8 16 19c0 7-4 12-7 14v8H23v-8c-3-2-7-7-7-14Z" fill="#f3efe6" stroke="#2c251d" strokeWidth="2.6" strokeLinejoin="round" />
          <circle cx="25" cy="30" r="5" fill="#231c15" />
          <circle cx="39" cy="30" r="5" fill="#231c15" />
          <path d="M32 35l-3 5h6l-3-5Z" fill="#231c15" />
          <path d="M27 46v6M32 46v6M37 46v6" stroke="#2c251d" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );
      break;
    case "anchor":
      content = (
        <g>
          <circle cx="32" cy="14" r="5" fill="none" stroke="#cbd5e1" strokeWidth="4.2" />
          <path d="M32 19v33M22 25h20" stroke="#94a3b8" strokeWidth="5" strokeLinecap="round" />
          <path d="M13 36c0 12 8.5 18 19 18s19-6 19-18" fill="none" stroke="#cbd5e1" strokeWidth="5" strokeLinecap="round" />
          <path d="M10 38l4-8 6 6M54 38l-4-8-6 6" fill="#e2e8f0" stroke="#1e293b" strokeWidth="2" strokeLinejoin="round" />
        </g>
      );
      break;
    case "compass":
      content = (
        <g>
          <circle cx="32" cy="32" r="22" fill="#e7be6b" stroke="#4a2e08" strokeWidth="3" />
          <circle cx="32" cy="32" r="17" fill="#fdf6e3" stroke="#855a1c" strokeWidth="1.8" />
          <path d="M32 13l5 19-5 5-5-5 5-19Z" fill="#e04338" stroke="#3d0f0b" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M32 51l-5-19 5-5 5 5-5 19Z" fill="#334155" stroke="#0f172a" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="32" cy="32" r="3" fill="#e7be6b" stroke="#4a2e08" strokeWidth="1.5" />
        </g>
      );
      break;
    case "cobra":
      content = (
        <g>
          {/* Hood */}
          <path d="M16 32c0-11 6-19 16-19s16 8 16 19c0 6-5 10-9 11l-7-3-7 3c-4-1-9-5-9-11Z" fill="#a87c32" stroke="#342307" strokeWidth="2.5" strokeLinejoin="round" />
          {/* Coiled body */}
          <path d="M22 44c0 5 22 5 22 0 0 6-5 10-11 10s-11-4-11-10Z" fill="#8b6220" stroke="#342307" strokeWidth="2.4" />
          {/* Head & hood markings */}
          <ellipse cx="32" cy="24" rx="7" ry="8" fill="#d9aa4d" stroke="#342307" strokeWidth="2.2" />
          <circle cx="29" cy="22" r="1.8" fill="#181104" />
          <circle cx="35" cy="22" r="1.8" fill="#181104" />
          {/* Forked tongue */}
          <path d="M32 32v6l-3 3m3-3l3 3" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
      break;
    case "scorpion":
      content = (
        <g>
          {/* Curved tail */}
          <path d="M32 45c10 0 18-8 18-20 0-8-5-13-12-13" fill="none" stroke="#c2410c" strokeWidth="6" strokeLinecap="round" />
          <path d="M37 12l-6 3 4 4" fill="#ef4444" stroke="#450a0a" strokeWidth="2" strokeLinejoin="round" />
          {/* Body */}
          <ellipse cx="30" cy="39" rx="9" ry="11" fill="#ea580c" stroke="#431407" strokeWidth="2.4" />
          {/* Pincers */}
          <path d="M23 32l-9-8c-4 0-5-5-1-8 2 3 4 3 6 1M23 37l-11 4M37 37l9 4" fill="none" stroke="#c2410c" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="27" cy="34" r="1.6" fill="#1a0900" />
          <circle cx="33" cy="34" r="1.6" fill="#1a0900" />
        </g>
      );
      break;
    case "octopus":
      content = (
        <g>
          <path d="M16 42c-5 4-6 10-2 11M23 44c-2 6-1 10 2 11M32 45v10M41 44c2 6 1 10-2 11M48 42c5 4 6 10 2 11" fill="none" stroke="#c026d3" strokeWidth="5" strokeLinecap="round" />
          <path d="M15 30c0-10 7.5-18 17-18s17 8 17 18c0 8-5 15-17 15s-17-7-17-15Z" fill="#e879f9" stroke="#581c87" strokeWidth="2.5" />
          <circle cx="25" cy="31" r="3.2" fill="#1e1b4b" />
          <circle cx="39" cy="31" r="3.2" fill="#1e1b4b" />
          <circle cx="26" cy="30" r="1.1" fill="#fff" />
          <circle cx="40" cy="30" r="1.1" fill="#fff" />
        </g>
      );
      break;
    case "owl":
      content = (
        <g>
          <path d="M18 16l6 5h16l6-5v26c0 8-6 14-14 14s-14-6-14-14V16Z" fill="#9a6b3e" stroke="#36200d" strokeWidth="2.5" strokeLinejoin="round" />
          <ellipse cx="32" cy="43" rx="9" ry="10" fill="#edd5b0" />
          <circle cx="25" cy="29" r="6.5" fill="#fff7e2" stroke="#36200d" strokeWidth="2.2" />
          <circle cx="39" cy="29" r="6.5" fill="#fff7e2" stroke="#36200d" strokeWidth="2.2" />
          <circle cx="25" cy="29" r="2.8" fill="#1a120a" />
          <circle cx="39" cy="29" r="2.8" fill="#1a120a" />
          <path d="M29 34h6l-3 5-3-5Z" fill="#f59e0b" stroke="#36200d" strokeWidth="1.6" />
        </g>
      );
      break;
    case "fox":
      content = (
        <g>
          <path d="M14 12l12 10h12l12-10-4 26L32 52 18 38 14 12Z" fill="#ea580c" stroke="#4a1d06" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M18 38l14-6 14 6-14 14-14-14Z" fill="#fff7ed" />
          <circle cx="25" cy="31" r="2.2" fill="#1c0d04" />
          <circle cx="39" cy="31" r="2.2" fill="#1c0d04" />
          <circle cx="32" cy="49" r="3.5" fill="#1c0d04" />
        </g>
      );
      break;
    case "key":
      content = (
        <g>
          <circle cx="21" cy="25" r="11" fill="#f6c453" stroke="#5b3a06" strokeWidth="2.6" />
          <circle cx="21" cy="25" r="4.5" fill="#3a2517" />
          <path d="M29 33l23 21m-8-8l6-6m-1 11l6-6" fill="none" stroke="#f6c453" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
      break;
    case "chest":
      content = (
        <g>
          <rect x="10" y="22" width="44" height="28" rx="4" fill="#9a5523" stroke="#361c08" strokeWidth="2.5" />
          <path d="M10 26c0-8 6-12 22-12s22 4 22 12H10Z" fill="#b86b2d" stroke="#361c08" strokeWidth="2.5" />
          <path d="M10 30h44" stroke="#f5bd42" strokeWidth="4.5" />
          <rect x="27" y="26" width="10" height="12" rx="2" fill="#ffd166" stroke="#4a2c04" strokeWidth="2" />
          <circle cx="32" cy="31" r="1.8" fill="#361c08" />
        </g>
      );
      break;
    case "snowflake":
      content = (
        <g stroke="#bae6fd" strokeWidth="3.8" strokeLinecap="round">
          <path d="M32 9v46M12 21l40 22M52 21L12 43" />
          <path d="M32 16l-5-4m5 4l5-4M32 48l-5 4m5-4l5 4" stroke="#e0f2fe" strokeWidth="2.8" />
          <circle cx="32" cy="32" r="5" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="2" />
        </g>
      );
      break;
    case "volcano":
      content = (
        <g>
          <path d="M8 52L24 22h16l16 30H8Z" fill="#5c4033" stroke="#24150e" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M24 22l4 9 4-5 4 8 4-12H24Z" fill="#ff5722" />
          <circle cx="30" cy="13" r="4" fill="#9ca3af" opacity="0.85" />
          <circle cx="38" cy="10" r="5" fill="#d1d5db" opacity="0.8" />
        </g>
      );
      break;
    case "cactus":
      content = (
        <g>
          <path d="M26 52V18a6 6 0 0 1 12 0v34" fill="#2f9e44" stroke="#12451c" strokeWidth="2.5" />
          <path d="M26 32h-8v-9a4 4 0 0 1 8 0M38 28h8v-7a4 4 0 0 0-8 0" fill="#37b24d" stroke="#12451c" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M20 52h24" stroke="#b07d4f" strokeWidth="5" strokeLinecap="round" />
        </g>
      );
      break;
    case "crescent":
      content = (
        <g>
          <path d="M40 12a21 21 0 1 0 12 37A17 17 0 0 1 40 12Z" fill="#fde047" stroke="#713f12" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M47 16l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" fill="#fff9c4" />
        </g>
      );
      break;
    case "sun":
      content = (
        <g>
          <g stroke="#f59e0b" strokeWidth="4.2" strokeLinecap="round">
            <path d="M32 6v7M32 51v7M6 32h7M51 32h7M14 14l5 5M45 45l5 5M50 14l-5 5M19 45l-5 5" />
          </g>
          <circle cx="32" cy="32" r="14" fill="#facc15" stroke="#854d0e" strokeWidth="2.6" />
          <circle cx="27" cy="27" r="4" fill="#fef9c3" opacity="0.7" />
        </g>
      );
      break;
    case "castle":
      content = (
        <g>
          <path d="M12 52V20h7v6h6v-8h14v8h6v-6h7v32H12Z" fill="#d6c7b2" stroke="#3c2f21" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M27 52V38a5 5 0 0 1 10 0v14" fill="#4f331c" stroke="#24150a" strokeWidth="2" />
          <path d="M32 18V8l9 4-9 4" fill="#ef4444" stroke="#450a0a" strokeWidth="1.8" strokeLinejoin="round" />
        </g>
      );
      break;
    case "bomb":
      content = (
        <g>
          <path d="M38 18c2-6 7-8 12-5" fill="none" stroke="#c9a26b" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="51" cy="12" r="4" fill="#fbbf24" />
          <circle cx="30" cy="36" r="17" fill="#1e293b" stroke="#020617" strokeWidth="2.6" />
          <rect x="27" y="15" width="12" height="7" rx="2" fill="#475569" stroke="#020617" strokeWidth="2" />
          <path d="M21 29a9 9 0 0 1 6-5" fill="none" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
      break;
    case "potion":
      content = (
        <g>
          <rect x="26" y="10" width="12" height="9" rx="2" fill="#a8703b" stroke="#3b230f" strokeWidth="2" />
          <path d="M26 19h12v7l13 20a5 5 0 0 1-4 8H17a5 5 0 0 1-4-8l13-20v-7Z" fill="#e0f2fe" stroke="#1e3a5f" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M18 42l28 0-3 10H21l-3-10Z" fill="#ec4899" />
          <circle cx="29" cy="46" r="2.2" fill="#fbcfe8" />
          <circle cx="36" cy="48" r="1.7" fill="#fbcfe8" />
        </g>
      );
      break;
    case "hourglass":
      content = (
        <g>
          <path d="M18 11h28M18 53h28" stroke="#c4924c" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M21 14h22c0 11-9 14-9 18s9 7 9 18H21c0-11 9-14 9-18s-9-7-9-18Z" fill="#e0f2fe" stroke="#475569" strokeWidth="2.2" />
          <path d="M24 49c0-5 8-9 8-9s8 4 8 9H24Z" fill="#f59e0b" />
          <path d="M25 20h14l-7 8-7-8Z" fill="#f59e0b" />
        </g>
      );
      break;
    case "helmet":
      content = (
        <g>
          <path d="M32 7c9 0 16 5 18 13-6-3-12-4-18-4V7Z" fill="#dc2626" stroke="#450a0a" strokeWidth="2" />
          <path d="M16 34c0-11 7-18 16-18s16 7 16 18v12l-10 6H26l-10-6V34Z" fill="#cbd5e1" stroke="#1e293b" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M21 34h22v10l-11 4-11-4V34Z" fill="#1e293b" />
          <path d="M32 34v14" stroke="#cbd5e1" strokeWidth="3.5" />
        </g>
      );
      break;
    case "lantern":
      content = (
        <g>
          <path d="M24 14a8 8 0 0 1 16 0" fill="none" stroke="#6b472b" strokeWidth="3" />
          <path d="M20 18h24l4 5H16l4-5ZM18 47h28l-2 6H20l-2-6Z" fill="#475569" stroke="#0f172a" strokeWidth="2.2" />
          <rect x="21" y="23" width="22" height="24" rx="4" fill="#fde047" stroke="#854d0e" strokeWidth="2.4" />
          <path d="M32 28c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9Z" fill="#f97316" />
        </g>
      );
      break;
    case "crystal":
      content = (
        <g>
          <path d="M32 7l15 17-5 29H22L17 24 32 7Z" fill="#a855f7" stroke="#3b0764" strokeWidth="2.6" strokeLinejoin="round" />
          <path d="M32 7l6 18-6 28-6-28 6-18Z" fill="#d8b4fe" opacity="0.65" />
        </g>
      );
      break;
    case "axe":
      content = (
        <g>
          <path d="M18 54L46 12" stroke="#92400e" strokeWidth="6" strokeLinecap="round" />
          <path d="M34 12c11-1 18 5 19 16-7 1-13-1-18-6l-1-10Z" fill="#e2e8f0" stroke="#1e293b" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M46 14c3 3 5 7 5 12" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
      break;
    case "goblet":
      content = (
        <g>
          <path d="M18 12h28l-2 17c-1 7-6 11-12 11s-11-4-12-11l-2-17Z" fill="#f5bd42" stroke="#5a3605" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M32 40v11M22 52h20" stroke="#d9911e" strokeWidth="5" strokeLinecap="round" />
          <circle cx="32" cy="24" r="4" fill="#ef4444" stroke="#fff" strokeWidth="1.2" />
        </g>
      );
      break;
    case "beetle":
    default:
      content = (
        <g>
          <path d="M22 25l-10-4M42 25l10-4M20 35l-11 2M44 35l11 2M22 45l-9 7M42 45l9 7" stroke="#064e3b" strokeWidth="3.2" strokeLinecap="round" />
          <ellipse cx="32" cy="34" rx="13" ry="17" fill="#10b981" stroke="#064e3b" strokeWidth="2.5" />
          <path d="M32 17v34" stroke="#064e3b" strokeWidth="2.4" />
          <path d="M26 17c0-5 12-5 12 0" fill="#047857" stroke="#064e3b" strokeWidth="2.2" />
          <ellipse cx="26" cy="29" rx="3" ry="6" fill="#6ee7b7" opacity="0.6" />
        </g>
      );
      break;
  }

  return (
    <svg
      viewBox="0 0 64 64"
      className={`drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)] ${className}`}
      aria-hidden="true"
    >
      {content}
    </svg>
  );
}

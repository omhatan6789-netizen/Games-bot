import { ChessPieceSvg } from "../games/chess/ChessPieces";
import type { PieceColor, PieceType } from "../games/chess/chessEngine";
import { BombSvg, PotatoChipSvg, SafeCrumbsSvg } from "../games/chips/components/PotatoChipSvg";
import unoCoverImg from "../assets/images/uno_cover.jpg";
import { PoolIllustration } from "./PoolIllustrations";
import type { MiniGameId } from "./gamesRegistry";

interface GameCoverProps {
  gameId: MiniGameId;
}

const CHESS_PREVIEW: Array<Array<{ t: PieceType; c: PieceColor } | null>> = [
  [
    { t: "r", c: "b" }, { t: "n", c: "b" }, null, { t: "q", c: "b" },
    { t: "k", c: "b" }, { t: "b", c: "b" }, null, { t: "r", c: "b" },
  ],
  [
    { t: "p", c: "b" }, { t: "p", c: "b" }, { t: "p", c: "b" }, { t: "p", c: "b" },
    null, { t: "p", c: "b" }, { t: "p", c: "b" }, { t: "p", c: "b" },
  ],
  [
    null, null, null, null, { t: "p", c: "b" }, { t: "n", c: "b" }, null, null,
  ],
  [
    null, { t: "b", c: "b" }, null, { t: "p", c: "w" }, null, null, null, null,
  ],
  [
    { t: "p", c: "w" }, null, null, null, null, null, null, null,
  ],
  [
    null, null, { t: "n", c: "w" }, null, null, null, null, null,
  ],
];

export function GameCover({ gameId }: GameCoverProps) {
  if (gameId === "pool") {
    return <PoolIllustration variant="hero" />;
  }

  // Genuine in-game snapshot cover for Chips matching IMG_8191.jpeg!
  if (gameId === "chips") {
    return (
      <div className="loki-gingham-blue relative flex aspect-[16/10] w-full items-center justify-center gap-2.5 overflow-hidden rounded-2xl px-2.5">
        {/* Left glossy blue 3x3 tray with center bomb */}
        <div className="tray-blue-frame grid aspect-square w-[45%] max-w-[138px] grid-cols-3 gap-1 rounded-[14px] p-1.5 ring-1 ring-white/60">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div
              key={idx}
              className="tray-blue-well flex aspect-square items-center justify-center rounded-[7px] p-0.5"
            >
              {idx === 4 ? (
                <BombSvg lit />
              ) : (
                <PotatoChipSvg variant={idx} />
              )}
            </div>
          ))}
        </div>

        {/* Right glossy red 3x3 tray with eaten crumbs */}
        <div className="tray-red-frame grid aspect-square w-[45%] max-w-[138px] grid-cols-3 gap-1 rounded-[14px] p-1.5 ring-1 ring-white/60">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div
              key={idx}
              className="tray-red-well flex aspect-square items-center justify-center rounded-[7px] p-0.5"
            >
              {idx === 1 ? (
                <SafeCrumbsSvg />
              ) : (
                <PotatoChipSvg variant={(idx + 3) % 9} />
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Genuine miniature wooden Chess snapshot matching the video
  if (gameId === "chess") {
    return (
      <div className="loki-wood-bg relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-2xl p-2">
        <div className="loki-wood-board-frame w-[84%] max-w-[240px] rounded-[10px] p-1.5">
          <div className="grid grid-cols-8 overflow-hidden rounded-[3px]" dir="ltr">
            {CHESS_PREVIEW.map((row, r) =>
              row.map((piece, c) => {
                const isLight = (r + c) % 2 === 0;
                const isHighlight = (r === 3 && c === 3) || (r === 5 && c === 2);
                return (
                  <div
                    key={`${r}-${c}`}
                    style={{
                      backgroundColor: isHighlight
                        ? isLight
                          ? "#e8cb77"
                          : "#c59846"
                        : isLight
                          ? "#d9be93"
                          : "#94653d",
                    }}
                    className="flex aspect-square items-center justify-center p-[1px]"
                  >
                    {piece && <ChessPieceSvg type={piece.t} color={piece.c} />}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    );
  }

  // Crisp in-game Darts snapshot on warm walnut wall
  if (gameId === "darts") {
    const sectors = 20;
    return (
      <div className="loki-wood-bg relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-2xl">
        <svg viewBox="0 0 320 200" className="h-full w-full" role="img" aria-label="darts">
          <circle cx="160" cy="100" r="82" fill="#18110c" stroke="#c99c62" strokeWidth="3.5" />
          {Array.from({ length: sectors }).map((_, i) => {
            const a1 = ((i * 360) / sectors - 99) * (Math.PI / 180);
            const a2 = (((i + 1) * 360) / sectors - 99) * (Math.PI / 180);
            const even = i % 2 === 0;
            const dOuter = `M160,100 L${160 + 70 * Math.cos(a1)},${100 + 70 * Math.sin(a1)} A70,70 0 0,1 ${160 + 70 * Math.cos(a2)},${100 + 70 * Math.sin(a2)} Z`;
            const dDouble = `M${160 + 62 * Math.cos(a1)},${100 + 62 * Math.sin(a1)} L${160 + 70 * Math.cos(a1)},${100 + 70 * Math.sin(a1)} A70,70 0 0,1 ${160 + 70 * Math.cos(a2)},${100 + 70 * Math.sin(a2)} L${160 + 62 * Math.cos(a2)},${100 + 62 * Math.sin(a2)} A62,62 0 0,0 ${160 + 62 * Math.cos(a1)},${100 + 62 * Math.sin(a1)} Z`;
            const dTriple = `M${160 + 38 * Math.cos(a1)},${100 + 38 * Math.sin(a1)} L${160 + 46 * Math.cos(a1)},${100 + 46 * Math.sin(a1)} A46,46 0 0,1 ${160 + 46 * Math.cos(a2)},${100 + 46 * Math.sin(a2)} L${160 + 38 * Math.cos(a2)},${100 + 38 * Math.sin(a2)} A38,38 0 0,0 ${160 + 38 * Math.cos(a1)},${100 + 38 * Math.sin(a1)} Z`;
            return (
              <g key={i}>
                <path d={dOuter} fill={even ? "#1e1a17" : "#f2e3c8"} stroke="#8c7250" strokeWidth="0.7" />
                <path d={dDouble} fill={even ? "#c7352b" : "#257a4b"} stroke="#8c7250" strokeWidth="0.6" />
                <path d={dTriple} fill={even ? "#c7352b" : "#257a4b"} stroke="#8c7250" strokeWidth="0.6" />
              </g>
            );
          })}
          <circle cx="160" cy="100" r="14" fill="#257a4b" stroke="#c99c62" strokeWidth="1.2" />
          <circle cx="160" cy="100" r="6.5" fill="#c7352b" stroke="#f5e6d3" strokeWidth="1" />
          {/* Stuck Dart */}
          <g transform="translate(160 100) rotate(-32)">
            <line x1="0" y1="0" x2="48" y2="0" stroke="#e5c89e" strokeWidth="3.2" strokeLinecap="round" />
            <polygon points="40,0 56,-10 52,0 56,10" fill="#e11d48" />
          </g>
          {/* Second Dart */}
          <g transform="translate(160 59) rotate(-145)">
            <line x1="0" y1="0" x2="42" y2="0" stroke="#e5c89e" strokeWidth="2.8" strokeLinecap="round" />
            <polygon points="34,0 50,-9 46,0 50,9" fill="#38bdf8" />
          </g>
        </svg>
      </div>
    );
  }

  // Genuine in-game Snowball arena character snapshot (two winter fighters + arc!)
  if (gameId === "snowball") {
    return (
      <svg viewBox="0 0 320 200" className="aspect-[16/10] w-full rounded-2xl" role="img" aria-label="snowball">
        <defs>
          <linearGradient id="snowSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e3554" />
            <stop offset="65%" stopColor="#3c628d" />
            <stop offset="100%" stopColor="#77a2cb" />
          </linearGradient>
        </defs>
        <rect width="320" height="200" fill="url(#snowSky)" />
        {/* Mountains */}
        <polygon points="0,150 65,86 135,150" fill="#2e4d70" />
        <polygon points="105,150 185,78 270,150" fill="#284463" />
        <polygon points="220,150 285,92 320,130 320,150" fill="#35587f" />
        {/* Snow hills */}
        <path d="M0,145 Q80,122 160,152 Q240,175 320,138 L320,200 L0,200 Z" fill="#e9f3fc" />
        <path d="M0,156 Q95,142 180,168 Q255,188 320,158 L320,200 L0,200 Z" fill="#cde0f2" />
        {/* Dashed trajectory */}
        <path d="M78,108 Q160,26 244,104" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeDasharray="6 6" opacity="0.8" />
        {/* Flying snowball */}
        <circle cx="172" cy="60" r="8.5" fill="#ffffff" stroke="#a8c9e8" strokeWidth="1.5" />
        {/* Left Fighter (Player - Blue scarf) */}
        <g transform="translate(66, 114)">
          <rect x="-10" y="2" width="20" height="24" rx="8" fill="#2563eb" />
          <rect x="-11" y="0" width="22" height="6" rx="3" fill="#ef4444" />
          <circle cx="0" cy="-10" r="11" fill="#fde3c8" stroke="#2c1d13" strokeWidth="1.5" />
          <path d="M-11,-12 Q0,-26 11,-12 Z" fill="#2563eb" />
          <circle cx="0" cy="-24" r="3.5" fill="#ffffff" />
          <circle cx="4" cy="-10" r="1.6" fill="#1e293b" />
          <line x1="-5" y1="26" x2="-7" y2="38" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
          <line x1="5" y1="26" x2="8" y2="38" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
        </g>
        {/* Right Fighter (Bot - Red scarf) */}
        <g transform="translate(254, 112)">
          <rect x="-10" y="2" width="20" height="24" rx="8" fill="#dc2626" />
          <rect x="-11" y="0" width="22" height="6" rx="3" fill="#facc15" />
          <circle cx="0" cy="-10" r="11" fill="#fde3c8" stroke="#2c1d13" strokeWidth="1.5" />
          <path d="M-11,-12 Q0,-26 11,-12 Z" fill="#dc2626" />
          <circle cx="0" cy="-24" r="3.5" fill="#ffffff" />
          <circle cx="-4" cy="-10" r="1.6" fill="#1e293b" />
          <line x1="-5" y1="26" x2="-7" y2="38" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
          <line x1="5" y1="26" x2="8" y2="38" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
        </g>
        {/* Snowflakes */}
        {[[32, 34], [118, 28], [218, 42], [292, 26], [142, 92], [202, 116]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2.5" fill="#ffffff" opacity="0.75" />
        ))}
      </svg>
    );
  }

  // Genuine in-game Gravity Run character snapshot (red & blue runners flipping between wood floor/ceiling + spikes!)
  if (gameId === "gravity") {
    return (
      <svg viewBox="0 0 320 200" className="aspect-[16/10] w-full rounded-2xl" role="img" aria-label="gravity">
        <defs>
          <linearGradient id="gravBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2c1a0e" />
            <stop offset="50%" stopColor="#422614" />
            <stop offset="100%" stopColor="#26160c" />
          </linearGradient>
        </defs>
        <rect width="320" height="200" fill="url(#gravBg)" />
        {/* Wooden Ceiling & Floor tracks */}
        <rect x="0" y="0" width="320" height="28" fill="#5d391f" />
        <rect x="0" y="25" width="320" height="4" fill="#c99c62" />
        <rect x="0" y="172" width="320" height="28" fill="#5d391f" />
        <rect x="0" y="171" width="320" height="4" fill="#c99c62" />
        {/* Floor Spikes */}
        {[178, 194, 210, 226].map((x) => (
          <polygon key={x} points={`${x},171 ${x + 8},148 ${x + 16},171`} fill="#e5d5bc" stroke="#2c1a0e" strokeWidth="1.5" />
        ))}
        {/* Ceiling Spikes */}
        {[86, 102, 118].map((x) => (
          <polygon key={x} points={`${x},29 ${x + 8},52 ${x + 16},29`} fill="#e5d5bc" stroke="#2c1a0e" strokeWidth="1.5" />
        ))}
        {/* Wooden Crate obstacle */}
        <rect x="252" y="129" width="42" height="42" rx="6" fill="#8b5a2b" stroke="#d7ab71" strokeWidth="2.5" />
        <line x1="252" y1="129" x2="294" y2="171" stroke="#533418" strokeWidth="2.5" />
        <line x1="294" y1="129" x2="252" y2="171" stroke="#533418" strokeWidth="2.5" />
        {/* Red Runner flipping upward */}
        <path d="M98,136 L124,108 L142,84" stroke="#ef4444" strokeWidth="5" strokeLinecap="round" opacity="0.35" strokeDasharray="8 6" />
        <g transform="translate(148, 70)">
          <rect x="-12" y="-12" width="24" height="24" rx="6" fill="#ef4444" stroke="#fde2e2" strokeWidth="2" />
          <circle cx="5" cy="-3" r="2.8" fill="#ffffff" />
          <circle cx="6" cy="-3" r="1.2" fill="#1e1b4b" />
        </g>
        {/* Blue Runner on floor */}
        <g transform="translate(76, 155)">
          <rect x="-12" y="-12" width="24" height="24" rx="6" fill="#3b82f6" stroke="#dbeafe" strokeWidth="2" />
          <circle cx="5" cy="-3" r="2.8" fill="#ffffff" />
          <circle cx="6" cy="-3" r="1.2" fill="#0f172a" />
        </g>
        {/* Gravity flip arrows */}
        <path d="M198,68 L198,118 M190,78 L198,68 L206,78 M190,108 L198,118 L206,108" fill="none" stroke="#d7ab71" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  // Wooden Connect 4 snapshot
  if (gameId === "connect4") {
    const colors = [
      ["#24160c", "#24160c", "#24160c", "#24160c", "#24160c", "#24160c", "#24160c"],
      ["#24160c", "#24160c", "#24160c", "#c73c2e", "#24160c", "#24160c", "#24160c"],
      ["#24160c", "#24160c", "#dfb26b", "#dfb26b", "#c73c2e", "#24160c", "#24160c"],
      ["#24160c", "#c73c2e", "#dfb26b", "#c73c2e", "#dfb26b", "#dfb26b", "#24160c"],
    ];
    return (
      <div className="loki-wood-bg flex aspect-[16/10] w-full items-center justify-center rounded-2xl p-2">
        <svg viewBox="0 0 320 200" className="h-full w-full" role="img" aria-label="connect4">
          <rect x="38" y="20" width="244" height="160" rx="18" fill="#5b381f" stroke="#d7ab71" strokeWidth="3" />
          {colors.map((row, r) =>
            row.map((col, c) => (
              <circle key={`${r}-${c}`} cx={67 + c * 31} cy={51 + r * 33} r="11.5" fill={col} />
            ))
          )}
        </svg>
      </div>
    );
  }

  // Wooden Dots & Boxes snapshot
  if (gameId === "dots") {
    return (
      <div className="loki-wood-bg flex aspect-[16/10] w-full items-center justify-center rounded-2xl">
        <svg viewBox="0 0 320 200" className="h-full w-full" role="img" aria-label="dots">
          <rect x="92" y="42" width="56" height="56" rx="10" fill="#d7ab71" fillOpacity="0.32" />
          <rect x="148" y="98" width="56" height="56" rx="10" fill="#c73c2e" fillOpacity="0.34" />
          <g stroke="#593a23" strokeWidth="6" strokeLinecap="round">
            <line x1="92" y1="42" x2="228" y2="42" />
            <line x1="92" y1="98" x2="228" y2="98" />
            <line x1="92" y1="154" x2="228" y2="154" />
            <line x1="92" y1="42" x2="92" y2="154" />
            <line x1="148" y1="42" x2="148" y2="154" />
            <line x1="204" y1="42" x2="204" y2="154" />
          </g>
          <g stroke="#dfb26b" strokeWidth="7" strokeLinecap="round">
            <line x1="92" y1="42" x2="148" y2="42" />
            <line x1="92" y1="42" x2="92" y2="98" />
            <line x1="148" y1="42" x2="148" y2="98" />
            <line x1="92" y1="98" x2="148" y2="98" />
          </g>
          <g stroke="#d4503f" strokeWidth="7" strokeLinecap="round">
            <line x1="148" y1="98" x2="204" y2="98" />
            <line x1="148" y1="98" x2="148" y2="154" />
            <line x1="204" y1="98" x2="204" y2="154" />
            <line x1="148" y1="154" x2="204" y2="154" />
          </g>
          {[42, 98, 154].map((y) =>
            [92, 148, 204].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="7" fill="#f5e6d3" />)
          )}
        </svg>
      </div>
    );
  }

  // Wooden Word Guess snapshot
  if (gameId === "wordguess") {
    const tiles = [
      { ch: "ل", bg: "#2e7d52" },
      { ch: "ع", bg: "#c9963c" },
      { ch: "ب", bg: "#4a3221" },
      { ch: "ة", bg: "#2e7d52" },
    ];
    return (
      <div className="loki-wood-bg flex aspect-[16/10] w-full items-center justify-center rounded-2xl">
        <svg viewBox="0 0 320 200" className="h-full w-full" role="img" aria-label="wordguess">
          {tiles.map((t, i) => (
            <g key={i} transform={`translate(${54 + i * 56}, 70)`}>
              <rect width="48" height="52" rx="12" fill={t.bg} stroke="#d7ab71" strokeOpacity="0.45" strokeWidth="1.5" />
              <text x="24" y="34" textAnchor="middle" fill="#fff7ec" fontSize="24" fontWeight="900">
                {t.ch}
              </text>
            </g>
          ))}
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={54 + i * 56} y="134" width="48" height="32" rx="10" fill="#3a2517" stroke="#6c472a" strokeWidth="1.5" />
          ))}
          <rect x="74" y="28" width="172" height="24" rx="12" fill="#3b2517" stroke="#855a37" strokeWidth="1.5" />
          <rect x="94" y="36" width="132" height="8" rx="4" fill="#d7ab71" opacity="0.7" />
        </svg>
      </div>
    );
  }

  // Wooden Number Sort snapshot
  if (gameId === "numbersort") {
    const nums = [1, 2, 3, 4, 5, 6, 7, 8, 0];
    return (
      <div className="loki-wood-bg flex aspect-[16/10] w-full items-center justify-center rounded-2xl">
        <svg viewBox="0 0 320 200" className="h-full w-full" role="img" aria-label="numbersort">
          <rect x="82" y="18" width="156" height="164" rx="20" fill="#4f311b" stroke="#d7ab71" strokeWidth="2.5" />
          {nums.map((n, i) => {
            const r = Math.floor(i / 3);
            const c = i % 3;
            return n ? (
              <g key={n} transform={`translate(${94 + c * 46}, ${31 + r * 46})`}>
                <rect width="40" height="40" rx="10" fill={n <= 5 ? "#d7ab71" : "#784c2b"} stroke="#f3d8ad" strokeOpacity="0.4" strokeWidth="1.2" />
                <text
                  x="20"
                  y="27"
                  textAnchor="middle"
                  fill={n <= 5 ? "#24150a" : "#f7e8d2"}
                  fontSize="20"
                  fontWeight="900"
                >
                  {n}
                </text>
              </g>
            ) : (
              <rect key="empty" x={94 + c * 46} y={31 + r * 46} width="40" height="40" rx="10" fill="#21130a" />
            );
          })}
        </svg>
      </div>
    );
  }

  // Wooden Memory Match snapshot
  if (gameId === "memory") {
    const cards = ["?", "💎", "?", "⚡", "⚡", "?", "💎", "?"];
    return (
      <div className="loki-wood-bg flex aspect-[16/10] w-full items-center justify-center rounded-2xl">
        <svg viewBox="0 0 320 200" className="h-full w-full" role="img" aria-label="memory">
          {cards.map((sym, i) => {
            const r = Math.floor(i / 4);
            const c = i % 4;
            const open = sym !== "?";
            return (
              <g key={i} transform={`translate(${48 + c * 58}, ${34 + r * 68})`}>
                <rect
                  width="50"
                  height="60"
                  rx="12"
                  fill={open ? "#6c4526" : "#3a2517"}
                  stroke={open ? "#d7ab71" : "#5e3d24"}
                  strokeWidth="2.5"
                />
                <text x="25" y="38" textAnchor="middle" fill="#f5e6d3" fontSize={open ? "24" : "22"} fontWeight="900">
                  {sym}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  // Wooden Find Odd snapshot
  if (gameId === "find") {
    return (
      <div className="loki-wood-bg flex aspect-[16/10] w-full items-center justify-center rounded-2xl">
        <svg viewBox="0 0 320 200" className="h-full w-full" role="img" aria-label="find">
          <circle cx="96" cy="100" r="64" fill="#3c2516" stroke="#d7ab71" strokeWidth="3.5" />
          <circle cx="224" cy="100" r="64" fill="#3c2516" stroke="#c7503a" strokeWidth="3.5" />
          <text x="96" y="108" textAnchor="middle" fontSize="26">⭐</text>
          <text x="66" y="76" textAnchor="middle" fontSize="20">🎯</text>
          <text x="128" y="132" textAnchor="middle" fontSize="20">🔥</text>
          <text x="224" y="108" textAnchor="middle" fontSize="26">⭐</text>
          <text x="196" y="74" textAnchor="middle" fontSize="20">🍀</text>
          <text x="252" y="130" textAnchor="middle" fontSize="20">💎</text>
        </svg>
      </div>
    );
  }

  // UNO cover artwork (tracked & bundled for Telegram Mini App)
  if (gameId === "uno") {
    return (
      <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-2xl bg-[#6f2ad8]">
        <img
          src={unoCoverImg}
          alt="أونو"
          className="h-full w-full object-cover object-center"
        />
      </div>
    );
  }

  // Wooden Number Guess snapshot
  return (
    <div className="loki-wood-bg flex aspect-[16/10] w-full items-center justify-center rounded-2xl">
      <svg viewBox="0 0 320 200" className="h-full w-full" role="img" aria-label="numberguess">
        <rect x="64" y="42" width="192" height="116" rx="22" fill="#3c2516" stroke="#d7ab71" strokeWidth="3" />
        <text x="160" y="114" textAnchor="middle" fill="#f3c98b" fontSize="56" fontWeight="900">
          42
        </text>
        <text x="100" y="78" textAnchor="middle" fill="#52b788" fontSize="20" fontWeight="900">▲</text>
        <text x="220" y="138" textAnchor="middle" fill="#d4503f" fontSize="20" fontWeight="900">▼</text>
      </svg>
    </div>
  );
}

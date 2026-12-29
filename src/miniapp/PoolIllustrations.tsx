interface PoolIllustrationProps {
  variant: "hero" | "aim" | "power" | "type" | "black" | "cues";
}

function TableFrame({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 360 190" className="block h-auto w-full rounded-2xl">
      <defs>
        <linearGradient id="lokiRail" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6f3a18" />
          <stop offset="50%" stopColor="#52270f" />
          <stop offset="100%" stopColor="#3e1b09" />
        </linearGradient>
        <radialGradient id="lokiFelt" cx="50%" cy="45%" r="65%">
          <stop offset="0%" stopColor="#2f8fc9" />
          <stop offset="100%" stopColor="#145687" />
        </radialGradient>
      </defs>
      {/* Outer wood rail */}
      <rect width="360" height="190" rx="14" fill="url(#lokiRail)" />
      <rect x="14" y="14" width="332" height="162" rx="8" fill="#0d395c" />
      <rect x="18" y="18" width="324" height="154" rx="6" fill="url(#lokiFelt)" />

      {/* 6 pockets */}
      {[
        [18, 18],
        [180, 14],
        [342, 18],
        [18, 172],
        [180, 176],
        [342, 172],
      ].map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="13" fill="#090d12" stroke="#1e293b" strokeWidth="2" />
      ))}

      {/* Subtle table markings */}
      <line x1="92" y1="18" x2="92" y2="172" stroke="rgba(255,255,255,0.16)" strokeWidth="1.5" />
      <circle cx="92" cy="95" r="2.5" fill="rgba(255,255,255,0.22)" />
      <circle cx="268" cy="95" r="2.5" fill="rgba(255,255,255,0.22)" />

      {children}
    </svg>
  );
}

export function PoolIllustration({ variant }: PoolIllustrationProps) {
  if (variant === "cues") {
    const cues = [
      { name: "classic", body: "#c9965c", tip: "#38bdf8", accent: "#3f2410" },
      { name: "cobalt", body: "#2563eb", tip: "#e0f2fe", accent: "#0f172a" },
      { name: "crimson", body: "#dc2626", tip: "#fde68a", accent: "#450a0a" },
      { name: "emerald", body: "#059669", tip: "#a7f3d0", accent: "#022c22" },
      { name: "gold", body: "#d97706", tip: "#fef08a", accent: "#1e1b4b" },
    ];
    return (
      <svg viewBox="0 0 360 190" className="block h-auto w-full rounded-2xl bg-[#0e141b]">
        <rect width="360" height="190" rx="14" fill="#0e141b" />
        {cues.map((cue, idx) => {
          const y = 26 + idx * 33;
          return (
            <g key={cue.name}>
              <rect x="24" y={y} width="312" height="9" rx="4.5" fill={cue.accent} />
              <rect x="24" y={y} width="128" height="9" rx="4.5" fill={cue.body} />
              <rect x="148" y={y} width="12" height="9" fill="#e2e8f0" opacity="0.9" />
              <rect x="160" y={y + 1.5} width="166" height="6" rx="3" fill="#e8cfa8" />
              <rect x="326" y={y + 1.5} width="10" height="6" rx="2" fill={cue.tip} />
              <rect x="52" y={y} width="4" height="9" fill="#fbbf24" />
              <rect x="78" y={y} width="3" height="9" fill="#ffffff" opacity="0.65" />
              <rect x="108" y={y} width="6" height="9" fill="#fbbf24" opacity="0.8" />
            </g>
          );
        })}
      </svg>
    );
  }

  if (variant === "hero") {
    return (
      <TableFrame>
        {/* Aim line */}
        <line x1="126" y1="118" x2="262" y2="66" stroke="rgba(255,255,255,0.85)" strokeWidth="2" strokeDasharray="5 5" />
        <line x1="262" y1="66" x2="328" y2="30" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
        {/* Cue stick */}
        <line x1="20" y1="158" x2="112" y2="123" stroke="#e5b887" strokeWidth="5" strokeLinecap="round" />
        <line x1="20" y1="158" x2="62" y2="142" stroke="#1e293b" strokeWidth="6" strokeLinecap="round" />
        {/* Ghost circle */}
        <circle cx="248" cy="71" r="10" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="1.5" />
        {/* White cue ball */}
        <circle cx="126" cy="118" r="10" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
        {/* Red solid ball */}
        <circle cx="262" cy="66" r="10" fill="#ef4444" />
        <circle cx="262" cy="66" r="4" fill="#ffffff" />
        {/* Green ball */}
        <circle cx="304" cy="54" r="10" fill="#16a34a" />
        <circle cx="304" cy="54" r="4" fill="#ffffff" />
        {/* Black 8-ball */}
        <circle cx="212" cy="128" r="10" fill="#0f172a" />
        <circle cx="212" cy="128" r="4" fill="#ffffff" />
      </TableFrame>
    );
  }

  if (variant === "aim") {
    return (
      <TableFrame>
        <line x1="176" y1="92" x2="292" y2="126" stroke="rgba(255,255,255,0.9)" strokeWidth="2" />
        <circle cx="292" cy="126" r="11" fill="none" stroke="#ffffff" strokeWidth="1.8" strokeDasharray="3 3" />
        <line x1="36" y1="150" x2="162" y2="98" stroke="#f0c38e" strokeWidth="5.5" strokeLinecap="round" />
        <line x1="36" y1="150" x2="86" y2="129" stroke="#3b1d0c" strokeWidth="6.5" strokeLinecap="round" />
        <circle cx="176" cy="92" r="10.5" fill="#ffffff" />
      </TableFrame>
    );
  }

  if (variant === "power") {
    return (
      <TableFrame>
        <line x1="112" y1="78" x2="246" y2="128" stroke="rgba(255,255,255,0.85)" strokeWidth="1.8" strokeDasharray="4 4" />
        <line x1="30" y1="48" x2="100" y2="74" stroke="#e5b887" strokeWidth="5" strokeLinecap="round" />
        <circle cx="112" cy="78" r="10" fill="#ffffff" />
        <circle cx="246" cy="128" r="10" fill="#dc2626" />
        <circle cx="246" cy="128" r="4" fill="#ffffff" />
        {/* Side power slider */}
        <rect x="316" y="34" width="18" height="122" rx="9" fill="#0b1220" stroke="#475569" strokeWidth="1.5" />
        <rect x="320" y="72" width="10" height="80" rx="5" fill="url(#lokiFelt)" />
        <rect x="320" y="96" width="10" height="56" rx="5" fill="#f97316" />
        <circle cx="325" cy="72" r="8" fill="#38bdf8" stroke="#0f172a" strokeWidth="2" />
      </TableFrame>
    );
  }

  if (variant === "type") {
    return (
      <TableFrame>
        {/* Top ball strip showing assigned group */}
        <rect x="112" y="24" width="136" height="22" rx="11" fill="rgba(9,13,18,0.65)" />
        {["#eab308", "#2563eb", "#ef4444", "#7c3aed", "#f97316", "#16a34a"].map((c, idx) => (
          <circle key={idx} cx={128 + idx * 20} cy="35" r="6" fill={c} />
        ))}
        {/* Ball dropping into top-left pocket */}
        <circle cx="26" cy="26" r="10" fill="#ef4444" />
        <circle cx="26" cy="26" r="4" fill="#ffffff" />
        <line x1="92" y1="72" x2="36" y2="34" stroke="rgba(255,255,255,0.6)" strokeWidth="1.8" strokeDasharray="4 4" />
        <circle cx="152" cy="112" r="10" fill="#ffffff" />
      </TableFrame>
    );
  }

  // variant === "black"
  return (
    <TableFrame>
      <circle cx="220" cy="108" r="11" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
      <circle cx="220" cy="108" r="4.5" fill="#ffffff" />
      <line x1="112" y1="54" x2="210" y2="102" stroke="rgba(255,255,255,0.85)" strokeWidth="2" strokeDasharray="5 5" />
      <line x1="228" y1="113" x2="336" y2="168" stroke="#38bdf8" strokeWidth="2.2" />
      <circle cx="342" cy="172" r="16" fill="none" stroke="#38bdf8" strokeWidth="2.2" />
      <circle cx="112" cy="54" r="10" fill="#ffffff" />
    </TableFrame>
  );
}

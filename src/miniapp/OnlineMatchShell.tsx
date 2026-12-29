import { Loader2, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { useOnlineMatch } from "./OnlineMatchContext";
import { PlayerAvatar } from "./PlayerAvatar";

interface OnlineMatchShellProps {
  gameTitle: string;
  playerName: string;
  playerAvatar?: string | null;
  playerFrameId?: string | null;
  fallbackOpponentName: string;
  onExit: () => void;
  children: (opts: {
    opponentName: string;
    opponentAvatar: string | null;
    opponentFrameId: string | null;
    opponentDiscId: string | null;
    opponentCueId: string;
  }) => ReactNode;
}

export function OnlineMatchShell({
  gameTitle,
  playerName,
  playerAvatar = null,
  playerFrameId = null,
  fallbackOpponentName,
  onExit,
  children,
}: OnlineMatchShellProps) {
  const online = useOnlineMatch();

  const opponentName = online.opponent?.name || fallbackOpponentName;
  const opponentAvatar = online.opponent?.photoUrl || null;
  const opponentFrameId = online.opponent?.frameId || null;
  const opponentDiscId = online.opponent?.discId || null;
  const opponentCueId = online.opponent?.cueId || "basic";

  if (online.status === "error") {
    return (
      <div
        className="loki-wood-bg fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 px-6 text-center text-[#f6ead7]"
        dir="rtl"
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#d4503f]/45 bg-[#4a1c17]/70 text-[#ffb4a8]">
          <WifiOff className="h-8 w-8" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-black">{online.error || "تعذّر الدخول للمباراة"}</h2>
          <p className="text-xs font-semibold text-[#d5be9e]">
            تأكد من اتصال الإنترنت وحاول فتح رابط المباراة مجدداً.
          </p>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="loki-wood-btn-dark min-h-[48px] w-full max-w-xs cursor-pointer rounded-2xl text-sm font-black active:scale-95"
        >
          العودة
        </button>
      </div>
    );
  }

  if (online.status === "connecting" || online.status === "waiting") {
    return (
      <div
        className="loki-wood-bg fixed inset-0 z-50 flex flex-col items-center justify-between px-6 py-10 text-center text-[#f6ead7]"
        dir="rtl"
      >
        <div className="space-y-1">
          <p className="text-xs font-extrabold tracking-wide text-[#e5be79]">
            مباراة أونلاين مباشرة
          </p>
          <h2 className="text-2xl font-black text-[#f7ebda]">{gameTitle}</h2>
        </div>

        <div className="flex w-full max-w-sm flex-col items-center gap-6">
          <div className="flex w-full items-center justify-around gap-4" dir="ltr">
            <div className="flex flex-col items-center gap-2">
              <PlayerAvatar
                name={playerName}
                photoUrl={playerAvatar}
                frameId={playerFrameId}
                size="lg"
                className="ring-2 ring-[#d7ab71]/70 shadow-xl"
              />
              <span className="max-w-[120px] truncate text-sm font-extrabold text-[#f7ebda]">
                {playerName}
              </span>
            </div>

            <span className="text-base font-black text-[#d7ab71]">VS</span>

            <div className="flex flex-col items-center gap-2">
              {online.opponent ? (
                <PlayerAvatar
                  name={online.opponent.name}
                  photoUrl={online.opponent.photoUrl}
                  frameId={online.opponent.frameId}
                  size="lg"
                  className="ring-2 ring-[#66ab73]/70 shadow-xl"
                />
              ) : (
                <div className="flex h-[84px] w-[84px] items-center justify-center rounded-full border-2 border-dashed border-[#d7ab71]/55 bg-[#2b1a0e]/75">
                  <Loader2 className="h-7 w-7 animate-spin text-[#e5be79]" />
                </div>
              )}
              <span className="max-w-[120px] truncate text-sm font-extrabold text-[#e5cfa8]">
                {online.opponent?.name || "بانتظار صديقك..."}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-[#c99c62]/40 bg-[#2b1a0e]/85 px-4 py-2 text-xs font-extrabold text-[#f2d4a3]">
            <Loader2 className="h-4 w-4 animate-spin text-[#e5be79]" />
            <span>
              {online.status === "connecting"
                ? "جاري الاتصال بخادم المباريات..."
                : "بانتظار دخول صديقك لبدء المباراة فوراً..."}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onExit}
          className="loki-wood-btn-dark min-h-[48px] w-full max-w-xs cursor-pointer rounded-2xl text-sm font-black active:scale-95"
        >
          إلغاء والعودة
        </button>
      </div>
    );
  }

  return (
    <div className="relative h-dvh w-full">
      {children({
        opponentName,
        opponentAvatar,
        opponentFrameId,
        opponentDiscId,
        opponentCueId,
      })}

      {/* Non-blocking live connection / opponent presence pill */}
      {(!online.connected || (online.status === "playing" && online.opponent && !online.opponent.connected)) && (
        <div
          className="pointer-events-none fixed left-1/2 top-2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#d7ab71]/55 bg-[#2a170c]/92 px-3.5 py-1.5 text-[11px] font-extrabold text-[#ffe3a3] shadow-xl backdrop-blur"
          dir="rtl"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#ffd25f]" />
          <span>
            {!online.connected
              ? "جاري إعادة الاتصال..."
              : `انقطع اتصال ${opponentName} مؤقتاً...`}
          </span>
        </div>
      )}
    </div>
  );
}

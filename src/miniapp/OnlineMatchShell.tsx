import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Clock,
  Eye,
  Loader2,
  LogOut,
  MessageCircle,
  Play,
  Send,
  WifiOff,
  X,
} from "lucide-react";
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

function formatRemaining(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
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
  const [now, setNow] = useState(() => Date.now());
  const [chatOpen, setChatOpen] = useState(false);
  const [chatChannel, setChatChannel] = useState<"all" | "team">("all");
  const [chatDraft, setChatDraft] = useState("");
  const [seenAllCount, setSeenAllCount] = useState(0);
  const [seenTeamCount, setSeenTeamCount] = useState(0);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const isTeamMode = online.mode === "2vs2" && !online.isSpectator;
  const activeChannel: "all" | "team" = isTeamMode ? chatChannel : "all";
  const allMsgs = online.chatMessages.filter((m) => m.channel !== "team");
  const teamMsgs = online.chatMessages.filter((m) => m.channel === "team");
  const visibleChatMessages = activeChannel === "team" ? teamMsgs : allMsgs;

  useEffect(() => {
    if (online.status !== "waiting" || !online.expiresAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [online.status, online.expiresAt]);

  useEffect(() => {
    if (!chatOpen) return;
    if (activeChannel === "team") {
      setSeenTeamCount(teamMsgs.length);
    } else {
      setSeenAllCount(allMsgs.length);
    }
    chatScrollRef.current?.scrollTo({
      top: chatScrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [chatOpen, activeChannel, allMsgs.length, teamMsgs.length]);

  const unreadAll =
    chatOpen && activeChannel === "all" ? 0 : Math.max(0, allMsgs.length - seenAllCount);
  const unreadTeam =
    !isTeamMode || (chatOpen && activeChannel === "team")
      ? 0
      : Math.max(0, teamMsgs.length - seenTeamCount);
  const unread = chatOpen ? 0 : unreadAll + unreadTeam;

  const opponentName = online.opponent?.name || fallbackOpponentName;
  const opponentAvatar = online.opponent?.photoUrl || null;
  const opponentFrameId = online.opponent?.frameId || null;
  const opponentDiscId = online.opponent?.discId || null;
  const opponentCueId = online.opponent?.cueId || "basic";

  if (online.status === "error" || online.status === "expired") {
    return (
      <div
        className="loki-wood-bg fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 px-6 text-center text-[#f6ead7]"
        dir="rtl"
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#d4503f]/45 bg-[#4a1c17]/70 text-[#ffb4a8]">
          {online.status === "expired" ? (
            <Clock className="h-8 w-8" />
          ) : (
            <WifiOff className="h-8 w-8" />
          )}
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-black">
            {online.error || "انتهت مهلة هذه الغرفة (5 دقائق)"}
          </h2>
          <p className="text-xs font-semibold text-[#d5be9e]">
            يمكنك إنشاء غرفة تحدٍ جديدة في أي وقت.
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
    const joinedPlayers = online.players.filter(Boolean);
    const remainingMs = online.expiresAt ? Math.max(0, online.expiresAt - now) : null;
    const isMulti = online.maxPlayers > 2;

    return (
      <div
        className="loki-wood-bg fixed inset-0 z-50 flex flex-col items-center justify-between px-6 py-9 text-center text-[#f6ead7]"
        dir="rtl"
      >
        <div className="space-y-1.5">
          <p className="text-xs font-extrabold tracking-wide text-[#e5be79]">
            {online.mode === "2vs2"
              ? "مباراة فريقين (2vs2)"
              : isMulti
                ? `غرفة جماعية (حتى ${online.maxPlayers} لاعبين)`
                : "مباراة أونلاين مباشرة"}
          </p>
          <h2 className="text-2xl font-black text-[#f7ebda]">{gameTitle}</h2>
          {remainingMs !== null && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#c99c62]/40 bg-[#2b1a0e]/85 px-3 py-1 text-xs font-extrabold text-[#ffe3a3] tabular-nums">
              <Clock className="h-3.5 w-3.5 text-[#ffd25f]" />
              <span>المهلة المتبقية: {formatRemaining(remainingMs)}</span>
            </div>
          )}
        </div>

        <div className="flex w-full max-w-sm flex-col items-center gap-5">
          {isMulti ? (
            <div className="grid w-full grid-cols-2 gap-2.5">
              {Array.from({ length: online.maxPlayers }).map((_, idx) => {
                const p = online.players[idx];
                const teamLabel =
                  online.mode === "2vs2" ? (idx % 2 === 0 ? "فريق 1" : "فريق 2") : null;
                return (
                  <div
                    key={idx}
                    className={`flex items-center gap-2.5 rounded-2xl border p-2.5 ${
                      p
                        ? "border-[#c99c62]/60 bg-[#2f1d11]/90"
                        : "border-dashed border-[#c99c62]/30 bg-[#21130b]/65"
                    }`}
                  >
                    {p ? (
                      <PlayerAvatar
                        name={p.name}
                        photoUrl={p.photoUrl}
                        frameId={p.frameId}
                        size="sm"
                      />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dashed border-[#d7ab71]/45 text-xs font-bold text-[#c9ab80]">
                        {idx + 1}
                      </div>
                    )}
                    <div className="min-w-0 flex-1 text-start">
                      <p className="truncate text-xs font-extrabold text-[#f7ebda]">
                        {p ? p.name : "بانتظار لاعب..."}
                      </p>
                      {teamLabel && (
                        <p className="text-[10px] font-bold text-[#e5be79]">{teamLabel}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex w-full items-center justify-around gap-3" dir="ltr">
              <div className="flex min-w-[128px] flex-col items-center gap-2 p-3">
                <PlayerAvatar
                  name={playerName}
                  photoUrl={playerAvatar}
                  frameId={playerFrameId}
                  size="lg"
                  className="ring-2 ring-[#d7ab71]/70 shadow-xl"
                />
                <span className="max-w-[116px] truncate text-sm font-extrabold text-[#f7ebda]">
                  {playerName}
                </span>
              </div>

              <span className="text-base font-black text-[#d7ab71]">VS</span>

              <div className="flex min-w-[128px] flex-col items-center gap-2 p-3">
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
                <span className="max-w-[116px] truncate text-sm font-extrabold text-[#e5cfa8]">
                  {online.opponent?.name || "بانتظار صديقك..."}
                </span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 rounded-full border border-[#c99c62]/40 bg-[#2b1a0e]/85 px-4 py-2 text-xs font-extrabold text-[#f2d4a3]">
            <Loader2 className="h-4 w-4 animate-spin text-[#e5be79]" />
            <span>
              {online.status === "connecting"
                ? "جاري الاتصال بخادم المباريات..."
                : isMulti
                  ? joinedPlayers.length >= 2 && online.myIndex !== 0
                    ? `بانتظار صاحب التحدي يضغط «ابدأ» (${joinedPlayers.length}/${online.maxPlayers})`
                    : online.canStartMatch
                      ? `جاهز للبدء (${joinedPlayers.length}/${online.maxPlayers}) — اضغط «ابدأ»`
                      : `اللاعبون الحاليون: ${joinedPlayers.length}/${online.maxPlayers}`
                  : "بانتظار دخول صديقك لبدء المباراة فوراً..."}
            </span>
          </div>
        </div>

        <div className="flex w-full max-w-xs flex-col gap-2.5">
          {online.canStartMatch && (
            <button
              type="button"
              onClick={online.startMatch}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-300 via-amber-400 to-yellow-300 text-sm font-black text-amber-950 shadow-lg transition active:scale-95"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>ابدأ ({joinedPlayers.length} لاعبين)</span>
            </button>
          )}
          <button
            type="button"
            onClick={onExit}
            className="loki-wood-btn-dark min-h-[48px] w-full cursor-pointer rounded-2xl text-sm font-black active:scale-95"
          >
            إلغاء والعودة
          </button>
        </div>
      </div>
    );
  }

  const myTeam = online.me?.team ?? null;
  const others = online.players.filter((p, idx) => {
    if (!p || idx === online.myIndex) return false;
    if (activeChannel === "team") return myTeam !== null && p.team === myTeam;
    return true;
  });
  const myChatEnabled = online.chatPrivacy === "everyone";
  const allOthersBlocked =
    others.length > 0 && others.every((p) => p?.chatPrivacy === "none");
  const chatLockedReason = online.isSpectator
    ? "وضع المشاهدة — الدردشة للاعبين فقط."
    : !myChatEnabled
      ? "فعّل الدردشة على «الجميع» من إعدادات حسابك لتتمكن من الإرسال."
      : allOthersBlocked
        ? activeChannel === "team"
          ? "شريكك أغلق الدردشة من إعدادات حسابه."
          : "اللاعبون الآخرون أغلقوا الدردشة من إعدادات حساباتهم."
        : null;

  const handleSendChat = () => {
    const clean = chatDraft.trim();
    if (!clean || chatLockedReason) return;
    online.sendChat(clean, activeChannel);
    setChatDraft("");
  };

  return (
    <div className="relative h-dvh w-full">
      {/* Main Game View — locked against pointer interaction in Spectator mode */}
      <div className={online.isSpectator ? "pointer-events-none select-none h-full w-full" : "h-full w-full"}>
        {children({
          opponentName,
          opponentAvatar,
          opponentFrameId,
          opponentDiscId,
          opponentCueId,
        })}
      </div>

      {/* Spectator Mode Banner & Exit Control */}
      {online.isSpectator && (
        <div
          className="fixed inset-x-0 top-2 z-[75] flex items-center justify-between px-3"
          dir="rtl"
        >
          <div className="flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-[#23150b]/92 px-3 py-1.5 text-[11px] font-black text-amber-200 shadow-xl backdrop-blur">
            <Eye className="h-3.5 w-3.5 text-amber-300" />
            <span>وضع المشاهدة — لا يمكنك التفاعل</span>
            {online.spectatorCount > 1 && (
              <span className="ms-1 rounded-full bg-amber-300/20 px-1.5 text-[10px] tabular-nums">
                {online.spectatorCount}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onExit}
            className="flex h-9 items-center gap-1 rounded-full border border-white/25 bg-[#2a170c]/92 px-3 text-xs font-extrabold text-white shadow-lg backdrop-blur transition active:scale-95"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>خروج</span>
          </button>
        </div>
      )}

      {/* Spectator count chip for active players */}
      {!online.isSpectator && online.spectatorCount > 0 && (
        <div
          className="pointer-events-none fixed left-3 top-14 z-[55] flex items-center gap-1 rounded-full border border-amber-300/40 bg-[#24150c]/85 px-2.5 py-1 text-[10px] font-extrabold text-amber-200 backdrop-blur"
          dir="rtl"
        >
          <Eye className="h-3 w-3" />
          <span className="tabular-nums">{online.spectatorCount}</span>
        </div>
      )}

      {/* Non-blocking live connection / opponent presence pill */}
      {(!online.connected ||
        (online.status === "playing" &&
          online.maxPlayers === 2 &&
          online.opponent &&
          !online.opponent.connected)) && (
        <div
          className="pointer-events-none fixed left-1/2 top-2 z-[65] flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#d7ab71]/55 bg-[#2a170c]/92 px-3.5 py-1.5 text-[11px] font-extrabold text-[#ffe3a3] shadow-xl backdrop-blur"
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

      {/* Compact In-Game Floating Chat Button (bottom edge, non-intrusive) */}
      <button
        type="button"
        onClick={() => {
          setChatOpen((prev) => !prev);
          online.clearChatError();
        }}
        aria-label="الدردشة"
        className="fixed bottom-3 start-3 z-[78] flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#d7ab71]/55 bg-[#2a170c]/92 text-[#ffe3a3] shadow-xl backdrop-blur transition hover:bg-[#3a2212] active:scale-95"
      >
        {chatOpen ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
        {unread > 0 && (
          <span
            className={`absolute -end-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[10px] font-black text-white shadow ${
              unreadTeam > 0 ? "bg-emerald-500" : "bg-rose-500"
            }`}
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {/* Floating Compact Chat Drawer */}
      {chatOpen && (
        <div
          dir="rtl"
          className="fixed bottom-16 start-3 z-[78] flex w-[min(320px,calc(100vw-24px))] flex-col overflow-hidden rounded-3xl border border-[#d7ab71]/45 bg-[#1b1109]/95 text-[#f7ebda] shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
            <span className="text-xs font-black text-[#ffe3a3]">
              {activeChannel === "team" ? "دردشة التيم (سرية)" : "دردشة المباراة"}
            </span>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* All / Team channel switcher in 2vs2 matches */}
          {isTeamMode && (
            <div className="grid grid-cols-2 gap-1.5 border-b border-white/10 bg-black/25 p-1.5">
              <button
                type="button"
                onClick={() => {
                  setChatChannel("all");
                  online.clearChatError();
                }}
                className={`relative flex cursor-pointer items-center justify-center gap-1 rounded-2xl py-1.5 text-[11px] font-black transition ${
                  activeChannel === "all"
                    ? "bg-amber-400 text-amber-950 shadow"
                    : "bg-white/8 text-[#e5cfa8] hover:bg-white/15"
                }`}
              >
                <span>الكل</span>
                {unreadAll > 0 && (
                  <span className="rounded-full bg-rose-500 px-1.5 text-[9px] font-black text-white">
                    {unreadAll}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setChatChannel("team");
                  online.clearChatError();
                }}
                className={`relative flex cursor-pointer items-center justify-center gap-1 rounded-2xl py-1.5 text-[11px] font-black transition ${
                  activeChannel === "team"
                    ? "bg-emerald-400 text-emerald-950 shadow"
                    : "bg-white/8 text-emerald-200/85 hover:bg-white/15"
                }`}
              >
                <span>التيم فقط</span>
                {unreadTeam > 0 && (
                  <span className="rounded-full bg-emerald-500 px-1.5 text-[9px] font-black text-white">
                    {unreadTeam}
                  </span>
                )}
              </button>
            </div>
          )}

          <div
            ref={chatScrollRef}
            className="max-h-52 min-h-[120px] space-y-2 overflow-y-auto px-3 py-2.5"
          >
            {visibleChatMessages.length === 0 ? (
              <p className="py-6 text-center text-[11px] font-semibold text-[#c9ab80]/75">
                {chatLockedReason ||
                  (activeChannel === "team"
                    ? "رسائل هذا القسم لا يراها إلا شريكك في الفريق فقط"
                    : "ابدأ المحادثة مع اللاعبين...")}
              </p>
            ) : (
              visibleChatMessages.map((m) => {
                const isMine = m.fromSlot === online.myIndex && !online.isSpectator;
                const isTeamMsg = m.channel === "team";
                return (
                  <div
                    key={m.id}
                    className={`flex items-end gap-1.5 ${isMine ? "justify-end" : "justify-start"}`}
                  >
                    {!isMine && (
                      <PlayerAvatar
                        name={m.fromName}
                        photoUrl={m.fromAvatar}
                        frameId={m.fromFrameId}
                        size="xs"
                        className="!h-6 !w-6 shrink-0"
                      />
                    )}
                    <div
                      className={`max-w-[78%] rounded-2xl px-3 py-1.5 text-xs ${
                        isMine
                          ? isTeamMsg
                            ? "bg-emerald-400/95 font-bold text-emerald-950"
                            : "bg-amber-400/90 font-bold text-amber-950"
                          : isTeamMsg
                            ? "border border-emerald-400/40 bg-emerald-950/75 text-emerald-100"
                            : "bg-white/12 text-[#f7ebda]"
                      }`}
                    >
                      {!isMine && (
                        <div className="mb-0.5 flex items-center gap-1">
                          <p
                            className={`text-[10px] font-extrabold ${
                              isTeamMsg ? "text-emerald-300" : "text-[#f2cfa0]"
                            }`}
                          >
                            {m.fromName}
                          </p>
                          {isTeamMsg && (
                            <span className="rounded bg-emerald-400/20 px-1 text-[8px] font-black text-emerald-200">
                              تيم
                            </span>
                          )}
                        </div>
                      )}
                      <p className="break-words leading-snug">{m.text}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {(chatLockedReason || online.chatError) && (
            <div className="border-t border-white/10 bg-rose-950/50 px-3 py-1.5 text-[10px] font-bold text-rose-200">
              {online.chatError || chatLockedReason}
            </div>
          )}

          {!online.isSpectator && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendChat();
              }}
              className="flex items-center gap-1.5 border-t border-white/10 p-2"
            >
              <input
                type="text"
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                disabled={Boolean(chatLockedReason)}
                maxLength={200}
                placeholder={
                  chatLockedReason
                    ? "الدردشة مغلقة"
                    : activeChannel === "team"
                      ? "رسالة سرية للتيم..."
                      : "اكتب رسالة للجميع..."
                }
                className={`h-9 flex-1 rounded-full border bg-black/35 px-3 text-xs text-white placeholder:text-white/45 focus:outline-none disabled:opacity-50 ${
                  activeChannel === "team"
                    ? "border-emerald-400/40 focus:border-emerald-300"
                    : "border-white/15 focus:border-amber-300/60"
                }`}
              />
              <button
                type="submit"
                disabled={Boolean(chatLockedReason) || !chatDraft.trim()}
                aria-label="إرسال"
                className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition disabled:opacity-40 ${
                  activeChannel === "team"
                    ? "bg-emerald-400 text-emerald-950 hover:bg-emerald-300"
                    : "bg-amber-400 text-amber-950 hover:bg-amber-300"
                }`}
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

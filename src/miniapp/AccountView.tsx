import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Gift,
  Globe,
  ImagePlus,
  MailPlus,
  MessageCircle,
  Moon,
  Package,
  Sun,
  Trash2,
  Users,
  UsersRound,
} from "lucide-react";
import { BRAND_NAME, LANGUAGE_OPTIONS, type TranslationDict } from "./i18n";
import { compressAvatarFile, compressBannerFile } from "./imageUpload";
import { PlayerAvatar } from "./PlayerAvatar";
import type { ChatPrivacy, LangCode, SheetKey, TelegramUserInfo } from "./types";

interface AccountViewProps {
  t: TranslationDict;
  lang: LangCode;
  isRtl: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onChangeLang: (lang: LangCode) => void;
  chatPrivacy: ChatPrivacy;
  onCycleChatPrivacy: () => void;
  user: TelegramUserInfo | null;
  equippedFrameId: string | null;
  ownedItemsCount?: number;
  hasCustomAvatar?: boolean;
  customBanner?: string | null;
  onChangeCustomAvatar: (dataUrl: string | null) => void;
  onChangeCustomBanner: (dataUrl: string | null) => void;
  onToast: (msg: string) => void;
  stats: {
    matches: number;
    winRate: number;
    rank: number | null;
    friends: number;
    groups: number;
    invites: number;
  };
  onOpenSheet: (sheet: SheetKey) => void;
}

export function AccountView({
  t,
  lang,
  isRtl,
  isDark,
  onToggleTheme,
  onChangeLang,
  chatPrivacy,
  onCycleChatPrivacy,
  user,
  equippedFrameId,
  ownedItemsCount = 0,
  hasCustomAvatar = false,
  customBanner = null,
  onChangeCustomAvatar,
  onChangeCustomBanner,
  onToast,
  stats,
  onOpenSheet,
}: AccountViewProps) {
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const langMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!langMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [langMenuOpen]);

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressAvatarFile(file);
      onChangeCustomAvatar(dataUrl);
      onToast("تم تحديث صورة الأفاتار");
    } catch {
      onToast("تعذّر تحميل الصورة، جرّب صورة بصيغة JPG أو PNG");
    } finally {
      inputEl.value = "";
    }
  };

  const handleBannerFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressBannerFile(file);
      onChangeCustomBanner(dataUrl);
      onToast("تم تحديث خلفية الحساب");
    } catch {
      onToast("تعذّر تحميل الخلفية، جرّب صورة بصيغة JPG أو PNG");
    } finally {
      inputEl.value = "";
    }
  };

  const displayName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim() ||
    (user?.username ? `@${user.username}` : t.guestName);

  const currentLang = LANGUAGE_OPTIONS.find((item) => item.code === lang) || LANGUAGE_OPTIONS[0];
  const ChevronIcon = isRtl ? ChevronLeft : ChevronRight;

  const privacyLabel =
    chatPrivacy === "friends"
      ? t.chatFriends
      : chatPrivacy === "everyone"
        ? t.chatEveryone
        : t.chatNone;

  return (
    <div className="space-y-4 pb-28">
      {/* Visually hidden file pickers triggered natively via <label htmlFor> */}
      <input
        id="loki-avatar-upload"
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={handleAvatarFile}
      />
      <input
        id="loki-banner-upload"
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={handleBannerFile}
      />

      {/* Profile Hero Backdrop (supports custom uploaded background behind header, avatar & name) */}
      <section
        className={`relative -mx-4 overflow-hidden px-4 pb-7 pt-3 ${
          customBanner ? "rounded-b-[32px] shadow-xl shadow-black/25" : ""
        }`}
      >
        {customBanner && (
          <>
            <img
              src={customBanner}
              alt=""
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(16,10,36,0.48) 0%, rgba(16,10,36,0.28) 45%, rgba(16,10,36,0.82) 100%)",
              }}
            />
          </>
        )}

        {/* Header */}
        <header className="relative z-20 flex items-center justify-between gap-4">
          <h1
            className={`text-3xl font-extrabold tracking-tight leading-none ${
              customBanner
                ? "text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]"
                : "text-slate-900 dark:text-white"
            }`}
          >
            {t.accountTitle}
          </h1>

          <div className="flex items-center gap-2" ref={langMenuRef}>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? t.themeLight : t.themeDark}
              className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border transition active:scale-95 ${
                customBanner
                  ? "border-white/25 bg-black/35 text-white backdrop-blur-md hover:bg-black/50"
                  : "border-violet-200 bg-white text-violet-700 hover:bg-violet-50 dark:border-[#342764] dark:bg-[#191233] dark:text-violet-200 dark:hover:bg-[#231947]"
              }`}
            >
              {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>

            <button
              type="button"
              onClick={() => setLangMenuOpen((prev) => !prev)}
              aria-label={t.language}
              className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border transition active:scale-95 ${
                customBanner
                  ? "border-white/25 bg-black/35 text-white backdrop-blur-md hover:bg-black/50"
                  : "border-violet-200 bg-white text-violet-700 hover:bg-violet-50 dark:border-[#342764] dark:bg-[#191233] dark:text-violet-200 dark:hover:bg-[#231947]"
              }`}
            >
              <Globe className="h-5 w-5" />
            </button>

            {langMenuOpen && (
              <div
                role="menu"
                className={`absolute top-14 z-50 w-56 overflow-hidden rounded-2xl border border-violet-200 bg-white p-1.5 shadow-xl dark:border-[#3a2c6f] dark:bg-[#1d153b] ${
                  isRtl ? "left-0" : "right-0"
                }`}
              >
                {LANGUAGE_OPTIONS.map((option) => {
                  const selected = option.code === lang;
                  return (
                    <button
                      key={option.code}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onChangeLang(option.code);
                        setLangMenuOpen(false);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm transition ${
                        selected
                          ? "bg-violet-500/15 font-extrabold text-violet-700 dark:bg-violet-500/25 dark:text-violet-200"
                          : "font-medium text-slate-700 hover:bg-violet-50 dark:text-violet-100/85 dark:hover:bg-[#2a1f52]"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {selected && <Check className="h-4 w-4 shrink-0" />}
                        <span>{option.label}</span>
                      </span>
                      <span className="text-[11px] font-bold text-slate-400 dark:text-violet-300/60">
                        {option.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </header>

        {/* Centered Avatar (tap label to upload manual avatar natively) & Name */}
        <div className="relative z-10 mt-5 flex flex-col items-center text-center">
          <div className="relative inline-flex items-center justify-center">
            <label
              htmlFor="loki-avatar-upload"
              aria-label="تغيير صورة الأفاتار"
              className="group relative inline-flex cursor-pointer items-center justify-center rounded-full transition active:scale-95"
            >
              <PlayerAvatar
                name={displayName}
                photoUrl={user?.photo_url}
                frameId={equippedFrameId}
                size="xl"
                targetAvatarPx={96}
                minFramePx={156}
                maxFramePx={204}
                className={equippedFrameId ? "" : "!h-[116px] !w-[116px]"}
              />
              <span className="pointer-events-none absolute bottom-1 end-2 z-20 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-violet-600 text-white shadow-lg transition group-hover:bg-violet-500 dark:border-[#160f30]">
                <Camera className="h-4.5 w-4.5" />
              </span>
            </label>

            {hasCustomAvatar && (
              <button
                type="button"
                onClick={() => {
                  onChangeCustomAvatar(null);
                  onToast("تم حذف الأفاتار اليدوي");
                }}
                aria-label="حذف الأفاتار اليدوي"
                className="absolute bottom-1 start-2 z-30 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-black/70 text-rose-300 shadow-md backdrop-blur-xs transition hover:bg-rose-600 hover:text-white active:scale-95"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <h2
            className={`mt-3.5 text-xl font-extrabold ${
              customBanner
                ? "text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)]"
                : "text-slate-900 dark:text-white"
            }`}
          >
            {displayName}
          </h2>
        </div>

        {/* Subtle bottom-corner background picker & clear button */}
        <div className="relative z-20 mt-3 flex items-center justify-end gap-2">
          {customBanner && (
            <button
              type="button"
              onClick={() => {
                onChangeCustomBanner(null);
                onToast("تم إزالة خلفية الحساب");
              }}
              aria-label="إزالة خلفية الحساب"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/45 text-rose-200 backdrop-blur-md transition hover:bg-rose-600 hover:text-white active:scale-95"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <label
            htmlFor="loki-banner-upload"
            className={`inline-flex h-8 cursor-pointer select-none items-center gap-1.5 rounded-full border px-3.5 text-[11px] font-extrabold backdrop-blur-md transition active:scale-95 ${
              customBanner
                ? "border-white/25 bg-black/45 text-white hover:bg-black/65"
                : "border-violet-200 bg-white/85 text-violet-700 hover:bg-violet-50 dark:border-[#342764] dark:bg-[#191233]/85 dark:text-violet-200 dark:hover:bg-[#231947]"
            }`}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>{customBanner ? "تغيير الخلفية" : "إضافة خلفية"}</span>
          </label>
        </div>
      </section>

      {/* 4-column stat row */}
      <section className="grid grid-cols-4 divide-x divide-violet-200/70 rounded-2xl border border-violet-200/80 bg-white/95 py-3.5 dark:divide-[#2e2258] dark:border-[#30245c] dark:bg-[#191233]/95 rtl:divide-x-reverse">
        <div className="flex flex-col items-center">
          <span className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
            {stats.matches}
          </span>
          <span className="mt-0.5 text-[11px] text-slate-500 dark:text-violet-200/65">
            {t.matches}
          </span>
        </div>
        <div className="flex flex-col items-center">
          <span className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
            {stats.winRate}%
          </span>
          <span className="mt-0.5 text-[11px] text-slate-500 dark:text-violet-200/65">
            {t.winRate}
          </span>
        </div>
        <div className="flex flex-col items-center">
          <span className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
            {stats.rank ? `#${stats.rank}` : "—"}
          </span>
          <span className="mt-0.5 text-[11px] text-slate-500 dark:text-violet-200/65">
            {t.rank}
          </span>
        </div>
        <div className="flex flex-col items-center">
          <span className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
            {stats.friends}
          </span>
          <span className="mt-0.5 text-[11px] text-slate-500 dark:text-violet-200/65">
            {t.friends}
          </span>
        </div>
      </section>

      {/* Menu Group 1 */}
      <section className="overflow-hidden rounded-3xl border border-violet-200/80 bg-white/95 divide-y divide-violet-200/60 dark:border-[#30245c] dark:bg-[#191233]/95 dark:divide-[#291f4f]">
        {[
          { key: "frames" as const, label: t.framesAndLook, icon: Package, count: ownedItemsCount > 0 ? ownedItemsCount : null, desc: null },
          { key: "friends" as const, label: t.friends, icon: Users, count: stats.friends, desc: null },
          { key: "groups" as const, label: t.myGroups, icon: UsersRound, count: stats.groups, desc: t.myGroupsDesc },
          { key: "invites" as const, label: t.myInvites, icon: MailPlus, count: stats.invites, desc: null },
          { key: "gifts" as const, label: t.gifts, icon: Gift, count: null, desc: null },
        ].map(({ key, label, icon: Icon, count, desc }) => (
          <button
            key={key}
            type="button"
            onClick={() => onOpenSheet(key)}
            className="flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-start transition hover:bg-violet-50/70 active:bg-violet-100/70 dark:hover:bg-[#221944] dark:active:bg-[#2c2157]"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <Icon className="h-5 w-5 shrink-0 text-violet-500 dark:text-violet-300" />
              <div className="min-w-0">
                <span className="block text-sm font-bold text-slate-900 dark:text-white">
                  {label}
                </span>
                {desc && (
                  <span className="mt-0.5 block text-xs text-slate-500 dark:text-violet-200/65">
                    {desc}
                  </span>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 text-slate-400 dark:text-violet-300/60">
              {count !== null && (
                <span className="text-sm font-bold text-slate-700 dark:text-violet-100 tabular-nums">
                  {count}
                </span>
              )}
              <ChevronIcon className="h-4 w-4" />
            </div>
          </button>
        ))}
      </section>

      {/* Menu Group 2 */}
      <section className="overflow-hidden rounded-3xl border border-violet-200/80 bg-white/95 divide-y divide-violet-200/60 dark:border-[#30245c] dark:bg-[#191233]/95 dark:divide-[#291f4f]">
        <button
          type="button"
          onClick={() => setLangMenuOpen(true)}
          className="flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-start transition hover:bg-violet-50/70 dark:hover:bg-[#221944]"
        >
          <div className="flex items-center gap-3.5">
            <Globe className="h-5 w-5 shrink-0 text-violet-500 dark:text-violet-300" />
            <div>
              <span className="block text-sm font-bold text-slate-900 dark:text-white">
                {t.language}
              </span>
              <span className="mt-0.5 block text-xs text-slate-500 dark:text-violet-200/65">
                {currentLang.label}
              </span>
            </div>
          </div>
          <ChevronIcon className="h-4 w-4 text-slate-400 dark:text-violet-300/60" />
        </button>

        <button
          type="button"
          onClick={onCycleChatPrivacy}
          className="flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-start transition hover:bg-violet-50/70 dark:hover:bg-[#221944]"
        >
          <div className="flex items-center gap-3.5">
            <MessageCircle className="h-5 w-5 shrink-0 text-violet-500 dark:text-violet-300" />
            <div>
              <span className="block text-sm font-bold text-slate-900 dark:text-white">
                {t.chatInGames}
              </span>
              <span className="mt-0.5 block text-xs text-slate-500 dark:text-violet-200/65">
                {t.chatPrefix} {privacyLabel}
              </span>
            </div>
          </div>
          <ChevronIcon className="h-4 w-4 text-slate-400 dark:text-violet-300/60" />
        </button>
      </section>

      <footer className="pt-2 text-center text-xs font-medium text-slate-400 dark:text-violet-300/45">
        © {BRAND_NAME} 2026
      </footer>
    </div>
  );
}

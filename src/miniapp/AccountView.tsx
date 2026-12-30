import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Film,
  Gift,
  Globe,
  ImagePlus,
  Lock,
  MessageCircle,
  Moon,
  Package,
  Sparkles,
  Sun,
  Trash2,
} from "lucide-react";
import { BRAND_NAME, LANGUAGE_OPTIONS, type TranslationDict } from "./i18n";
import {
  compressAvatarFile,
  compressBannerFile,
  isGifFile,
  isVideoFile,
  isVideoMediaUrl,
  readAnimatedMediaFile,
} from "./imageUpload";
import { PlayerAvatar } from "./PlayerAvatar";
import { MEDIA_UNLOCK_PRICE } from "./shopCatalog";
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
  mediaUnlocked?: boolean;
  isInfinite?: boolean;
  coins?: number;
  onUnlockMedia?: () => Promise<boolean> | void;
  onChangeCustomAvatar: (dataUrl: string | null) => void;
  onChangeCustomBanner: (dataUrl: string | null) => void;
  onToast: (msg: string) => void;
  stats: {
    matches: number;
    winRate: number;
    rank: number | null;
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
  mediaUnlocked = false,
  isInfinite = false,
  coins = 0,
  onUnlockMedia,
  onChangeCustomAvatar,
  onChangeCustomBanner,
  onToast,
  stats,
  onOpenSheet,
}: AccountViewProps) {
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [unlockingMedia, setUnlockingMedia] = useState(false);
  const langMenuRef = useRef<HTMLDivElement>(null);

  const canUseAnimated = Boolean(mediaUnlocked || isInfinite);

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

  const handleMediaError = (err: unknown, fallbackMsg: string) => {
    const code = err instanceof Error ? err.message : "";
    if (code === "VIDEO_TOO_LONG") {
      onToast("مدة الفيديو يجب أن لا تتجاوز 20 ثانية");
    } else if (code === "VIDEO_TOO_LARGE") {
      onToast("حجم الفيديو أو الصورة المتحركة كبير جداً، اختر ملفاً أصغر");
    } else if (code === "UNSUPPORTED_VIDEO") {
      onToast("يدعم الفيديو بصيغة MP4 أو WebM فقط");
    } else {
      onToast(fallbackMsg);
    }
  };

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    try {
      if (isVideoFile(file) || isGifFile(file)) {
        if (!canUseAnimated) {
          onToast(`يلزم تفعيل ميزة الفيديو والصور المتحركة (${MEDIA_UNLOCK_PRICE} عملة) أولاً`);
          return;
        }
        const dataUrl = await readAnimatedMediaFile(file, "avatar");
        onChangeCustomAvatar(dataUrl);
        onToast("تم تحديث الأفاتار المتحرك");
      } else {
        const dataUrl = await compressAvatarFile(file);
        onChangeCustomAvatar(dataUrl);
        onToast("تم تحديث صورة الأفاتار");
      }
    } catch (err) {
      handleMediaError(err, "تعذّر تحميل الصورة، جرّب صورة بصيغة JPG أو PNG");
    } finally {
      inputEl.value = "";
    }
  };

  const handleBannerFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    if (!canUseAnimated) {
      inputEl.value = "";
      onToast(
        `إضافة الخلفيات ضمن حزمة الخلفيات والفيديو والصور المتحركة (${MEDIA_UNLOCK_PRICE} عملة لمرة واحدة للأبد)`
      );
      return;
    }
    try {
      if (isVideoFile(file) || isGifFile(file)) {
        const dataUrl = await readAnimatedMediaFile(file, "banner");
        onChangeCustomBanner(dataUrl);
        onToast("تم تحديث الخلفية المتحركة");
      } else {
        const dataUrl = await compressBannerFile(file);
        onChangeCustomBanner(dataUrl);
        onToast("تم تحديث خلفية الحساب");
      }
    } catch (err) {
      handleMediaError(err, "تعذّر تحميل الخلفية، جرّب صورة بصيغة JPG أو PNG");
    } finally {
      inputEl.value = "";
    }
  };

  const handleUnlockClick = async () => {
    if (!onUnlockMedia || canUseAnimated || unlockingMedia) return;
    if (!isInfinite && coins < MEDIA_UNLOCK_PRICE) {
      onToast(`رصيدك غير كافٍ، تحتاج ${MEDIA_UNLOCK_PRICE} عملة لتفعيل الحزمة لمرة واحدة`);
      return;
    }
    setUnlockingMedia(true);
    try {
      await onUnlockMedia();
    } finally {
      setUnlockingMedia(false);
    }
  };

  const displayName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim() ||
    (user?.username ? `@${user.username}` : t.guestName);

  const currentLang = LANGUAGE_OPTIONS.find((item) => item.code === lang) || LANGUAGE_OPTIONS[0];
  const ChevronIcon = isRtl ? ChevronLeft : ChevronRight;
  const privacyLabel = chatPrivacy === "none" ? t.chatNone : t.chatEveryone;

  return (
    <div className="space-y-4 pb-28">
      {/* Visually hidden file pickers triggered natively via <label htmlFor> */}
      <input
        id="loki-avatar-upload"
        type="file"
        accept={canUseAnimated ? "image/*,video/mp4,video/webm" : "image/png,image/jpeg,image/jpg,image/webp"}
        className="sr-only"
        onChange={handleAvatarFile}
      />
      <input
        id="loki-banner-upload"
        type="file"
        accept="image/*,video/mp4,video/webm"
        disabled={!canUseAnimated}
        className="sr-only"
        onChange={handleBannerFile}
      />

      {/* Profile Hero Backdrop */}
      <section
        className={`relative -mx-4 overflow-hidden px-4 pb-7 pt-3 ${
          customBanner ? "rounded-b-[32px] shadow-xl shadow-black/25" : ""
        }`}
      >
        {customBanner && (
          <>
            {isVideoMediaUrl(customBanner) ? (
              <video
                src={customBanner}
                autoPlay
                loop
                muted
                playsInline
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <img
                src={customBanner}
                alt=""
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              />
            )}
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

        {/* Centered Avatar & Name */}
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
          {user?.id && (
            <span
              className={`mt-1 text-[11px] font-bold tabular-nums ${
                customBanner ? "text-white/80" : "text-slate-400 dark:text-violet-300/60"
              }`}
              dir="ltr"
            >
              ID: {user.id}
            </span>
          )}
        </div>

        {/* Bottom-corner background picker & clear button */}
        <div className="relative z-20 mt-3 flex flex-wrap items-center justify-end gap-2">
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
          {canUseAnimated ? (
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
          ) : (
            <button
              type="button"
              onClick={handleUnlockClick}
              disabled={unlockingMedia}
              className={`inline-flex h-8 cursor-pointer select-none items-center gap-1.5 rounded-full border px-3 text-[11px] font-extrabold backdrop-blur-md transition active:scale-95 disabled:opacity-50 ${
                customBanner
                  ? "border-amber-300/50 bg-black/55 text-amber-200 hover:bg-black/70"
                  : "border-amber-400/50 bg-amber-400/15 text-amber-700 hover:bg-amber-400/25 dark:border-amber-400/40 dark:bg-amber-400/15 dark:text-amber-200"
              }`}
            >
              <Lock className="h-3 w-3" />
              <span>{customBanner ? "تغيير الخلفية" : "إضافة خلفية"}</span>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400/25 px-1.5 py-0.5 text-[10px] font-black tabular-nums">
                {MEDIA_UNLOCK_PRICE}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* 3-column stat row */}
      <section className="grid grid-cols-3 divide-x divide-violet-200/70 rounded-2xl border border-violet-200/80 bg-white/95 py-3.5 dark:divide-[#2e2258] dark:border-[#30245c] dark:bg-[#191233]/95 rtl:divide-x-reverse">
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
      </section>

      {/* Animated Avatar / Video Unlock Card */}
      <section className="flex items-center justify-between gap-3 rounded-3xl border border-violet-200/80 bg-white/95 p-4 dark:border-[#30245c] dark:bg-[#191233]/95">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500/20 to-violet-500/20 text-fuchsia-600 dark:text-fuchsia-300">
            <Film className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-slate-900 dark:text-white">
              حزمة الخلفيات والفيديو والصور المتحركة
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-violet-200/65">
              {canUseAnimated
                ? isInfinite
                  ? "مفعّلة مجاناً لحسابك الـ VIP (خلفيات + GIF + فيديو حتى 20 ثانية)"
                  : "مفعّلة لحسابك مدى الحياة (غيّر الخلفية والفيديو و GIF حتى 20 ثانية مجاناً بأي وقت)"
                : `دفع مرة واحدة فقط (${MEDIA_UNLOCK_PRICE} عملة) لفتح الخلفيات والصور المتحركة والفيديو (حتى 20 ثانية) للأبد — بعدها غيّرها مجاناً بأي وقت`}
            </p>
          </div>
        </div>

        {canUseAnimated ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>مفعّل</span>
          </span>
        ) : (
          <button
            type="button"
            onClick={handleUnlockClick}
            disabled={unlockingMedia}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-2xl bg-gradient-to-l from-amber-300 via-amber-400 to-yellow-300 px-3.5 text-xs font-black text-amber-950 shadow-sm transition hover:brightness-105 active:scale-95 disabled:opacity-50"
          >
            <Coins className="h-3.5 w-3.5" />
            <span className="tabular-nums">{unlockingMedia ? "..." : MEDIA_UNLOCK_PRICE}</span>
          </button>
        )}
      </section>

      {/* Menu Group 1 (Collections & Gifts only) */}
      <section className="overflow-hidden rounded-3xl border border-violet-200/80 bg-white/95 divide-y divide-violet-200/60 dark:border-[#30245c] dark:bg-[#191233]/95 dark:divide-[#291f4f]">
        {[
          { key: "frames" as const, label: t.framesAndLook, icon: Package, count: ownedItemsCount > 0 ? ownedItemsCount : null },
          { key: "gifts" as const, label: t.gifts, icon: Gift, count: null },
        ].map(({ key, label, icon: Icon, count }) => (
          <button
            key={key}
            type="button"
            onClick={() => onOpenSheet(key)}
            className="flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-start transition hover:bg-violet-50/70 active:bg-violet-100/70 dark:hover:bg-[#221944] dark:active:bg-[#2c2157]"
          >
            <div className="flex min-w-0 items-center gap-3.5">
              <Icon className="h-5 w-5 shrink-0 text-violet-500 dark:text-violet-300" />
              <span className="block text-sm font-bold text-slate-900 dark:text-white">
                {label}
              </span>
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

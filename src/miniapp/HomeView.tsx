import {
  ChevronLeft,
  ChevronRight,
  Code2,
  Coins,
  Moon,
  Sun,
} from "lucide-react";
import { GameCover } from "./GameCover";
import { MINI_GAMES, type MiniGameId } from "./gamesRegistry";
import { BRAND_NAME, type TranslationDict } from "./i18n";
import { PlayerAvatar } from "./PlayerAvatar";
import { PlayerBannerBg } from "./PlayerBannerBg";
import type { LangCode, SheetKey, TelegramUserInfo } from "./types";

interface HomeViewProps {
  t: TranslationDict;
  lang: LangCode;
  isRtl: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  user: TelegramUserInfo | null;
  equippedFrameId: string | null;
  customBanner?: string | null;
  isInfinite?: boolean;
  stats: {
    rank: number | null;
    points: number;
    balance: number;
  };
  onAddBot: () => void;
  onOpenDeveloper: () => void;
  onOpenSheet: (sheet: SheetKey) => void;
  onOpenGame: (gameId: MiniGameId) => void;
}

export function HomeView({
  t,
  lang,
  isRtl,
  isDark,
  onToggleTheme,
  user,
  equippedFrameId,
  customBanner = null,
  isInfinite = false,
  stats,
  onAddBot,
  onOpenDeveloper,
  onOpenGame,
}: HomeViewProps) {
  const displayName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim() ||
    (user?.username ? `@${user.username}` : t.guestName);

  const ChevronIcon = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div className="space-y-4 pb-28">
      {/* Top Brand Row */}
      <header className="flex items-start justify-between gap-4 pt-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
            {BRAND_NAME}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-violet-200/70">
            {t.brandSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? t.themeLight : t.themeDark}
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-violet-200/80 bg-white text-violet-700 transition hover:bg-violet-50 active:scale-95 dark:border-[#342764] dark:bg-[#191233] dark:text-violet-200 dark:hover:bg-[#231947]"
        >
          {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </header>

      {/* Main Profile & CTA Card */}
      <section
        className={`relative overflow-hidden rounded-3xl border p-5 shadow-sm transition ${
          customBanner
            ? "border-white/20 bg-[#191233] shadow-xl shadow-black/30"
            : "border-violet-200/80 bg-white/95 dark:border-[#30245c] dark:bg-[#191233]/95 dark:shadow-lg dark:shadow-black/20"
        }`}
      >
        {customBanner && (
          <PlayerBannerBg
            src={customBanner}
            className="opacity-100"
            overlayClassName="bg-gradient-to-b from-[#0d081c]/35 via-[#0d081c]/48 to-[#0d081c]/75"
          />
        )}

        <div className="relative z-10">
          <div className="flex items-center gap-4">
            <PlayerAvatar
              name={displayName}
              photoUrl={user?.photo_url}
              frameId={equippedFrameId}
              size="lg"
              targetAvatarPx={54}
              minFramePx={88}
              maxFramePx={108}
            />

            <div className="min-w-0 flex-1">
              <h2
                className={`truncate text-xl font-extrabold ${
                  customBanner
                    ? "text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
                    : "text-slate-900 dark:text-white"
                }`}
              >
                {displayName}
              </h2>
              {user?.username && (
                <p
                  className={`mt-0.5 truncate text-xs font-medium ${
                    customBanner
                      ? "text-white/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]"
                      : "text-slate-500 dark:text-violet-300/70"
                  }`}
                >
                  @{user.username}
                </p>
              )}
            </div>
          </div>

          {/* 3-column stat strip */}
          <div
            className={`mt-5 grid grid-cols-3 divide-x rounded-2xl py-3.5 rtl:divide-x-reverse ${
              customBanner
                ? "divide-white/20 border border-white/15 bg-[#0f0a21]/60 backdrop-blur-md"
                : "divide-violet-200/70 bg-violet-50/80 dark:divide-[#2e2258] dark:bg-[#120d26]"
            }`}
          >
            <div className="flex flex-col items-center justify-center px-2">
              <span
                className={`text-[11px] font-medium ${
                  customBanner ? "text-white/80" : "text-slate-500 dark:text-violet-200/65"
                }`}
              >
                {t.rank}
              </span>
              <span
                className={`mt-1 text-lg font-extrabold tabular-nums ${
                  customBanner ? "text-white" : "text-slate-900 dark:text-white"
                }`}
              >
                {stats.rank ? `#${stats.rank}` : "#"}
              </span>
            </div>

            <div className="flex flex-col items-center justify-center px-2">
              <span
                className={`text-[11px] font-medium ${
                  customBanner ? "text-white/80" : "text-slate-500 dark:text-violet-200/65"
                }`}
              >
                {t.points}
              </span>
              <span
                className={`mt-1 flex items-center gap-1 text-lg font-extrabold tabular-nums ${
                  customBanner ? "text-white" : "text-slate-900 dark:text-white"
                }`}
              >
                <Coins className="h-4 w-4 text-amber-400" />
                {stats.points}
              </span>
            </div>

            <div className="flex flex-col items-center justify-center px-2">
              <span
                className={`text-[11px] font-medium ${
                  customBanner ? "text-white/80" : "text-slate-500 dark:text-violet-200/65"
                }`}
              >
                {t.balance}
              </span>
              <span
                className={`mt-1 flex items-center gap-1 text-lg font-extrabold tabular-nums ${
                  customBanner ? "text-white" : "text-slate-900 dark:text-white"
                }`}
              >
                <Coins className="h-4 w-4 text-violet-400" />
                {isInfinite ? "♾️" : stats.balance}
              </span>
            </div>
          </div>

          {/* Harmonious Primary CTA */}
          <button
            type="button"
            onClick={onAddBot}
            className="mt-4 flex h-[52px] w-full cursor-pointer items-center justify-center rounded-2xl bg-gradient-to-l from-violet-500 via-purple-500 to-fuchsia-500 px-6 text-base font-extrabold text-white shadow-lg shadow-purple-900/25 transition hover:brightness-110 active:scale-[0.985]"
          >
            {t.addBotCta}
          </button>
        </div>
      </section>

      {/* Developer Card */}
      <button
        type="button"
        onClick={onOpenDeveloper}
        className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-3xl border border-violet-200/80 bg-white/95 px-5 py-4 text-start shadow-sm transition hover:border-violet-400/60 active:scale-[0.99] dark:border-[#30245c] dark:bg-[#191233]/95 dark:shadow-none dark:hover:border-violet-500/60"
      >
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300">
            <Code2 className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-base font-extrabold text-slate-900 dark:text-white">
              المطور
            </h3>
            <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-violet-200/65" dir="ltr">
              @nawaf_sama
            </p>
          </div>
        </div>

        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-500 text-white shadow-sm shadow-violet-900/30">
          <ChevronIcon className="h-5 w-5" />
        </span>
      </button>

      {/* Games Section */}
      <section className="space-y-3 pt-1">
        <h3 className="px-1 text-lg font-extrabold text-slate-900 dark:text-white">
          {t.gamesSection}
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {MINI_GAMES.map((game) => (
            <button
              key={game.id}
              type="button"
              onClick={() => onOpenGame(game.id)}
              className="group cursor-pointer overflow-hidden rounded-3xl border border-violet-200/80 bg-white/95 p-2 text-start shadow-sm transition hover:border-violet-400 active:scale-[0.985] dark:border-[#30245c] dark:bg-[#191233]/95 dark:shadow-none dark:hover:border-violet-400/70"
            >
              <div className="overflow-hidden rounded-2xl">
                <GameCover gameId={game.id} />
              </div>
              <p className="px-1.5 pt-2.5 pb-1 text-center text-sm font-extrabold text-slate-900 dark:text-white">
                {game.title[lang]}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* How to challenge card */}
      <section className="rounded-3xl border border-violet-200/80 bg-white/95 p-5 shadow-sm dark:border-[#30245c] dark:bg-[#191233]/95 dark:shadow-none">
        <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
          {t.howToChallenge}
        </h3>

        <ol className="mt-4 space-y-4">
          {[
            { num: 1, title: t.step1Title, desc: t.step1Desc },
            { num: 2, title: t.step2Title, desc: t.step2Desc },
            { num: 3, title: t.step3Title, desc: t.step3Desc },
          ].map((step) => (
            <li key={step.num} className="flex items-start gap-3.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-100 text-sm font-extrabold text-violet-700 dark:bg-[#2a1f52] dark:text-violet-200 tabular-nums">
                {step.num}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {step.title}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-violet-200/65">
                  {step.desc}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <footer className="pt-2 text-center text-xs font-medium text-slate-400 dark:text-violet-300/45">
        © {BRAND_NAME} 2026
      </footer>
    </div>
  );
}

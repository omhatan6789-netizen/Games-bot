import { useEffect, useState } from "react";
import { Check, ChevronDown, SlidersHorizontal, Trophy, User, X } from "lucide-react";
import { GameCover } from "./GameCover";
import { MINI_GAMES, type MiniGameId } from "./gamesRegistry";
import type { TranslationDict } from "./i18n";
import type { LangCode, LeaderboardEntry } from "./types";

interface TopViewProps {
  t: TranslationDict;
  lang: LangCode;
  selectedGameId: "all" | MiniGameId;
  onSelectGame: (gameId: "all" | MiniGameId) => void;
  myRank: number | null;
  myPoints: number;
  leaderboard: LeaderboardEntry[];
  loading?: boolean;
}

export function TopView({
  t,
  lang,
  selectedGameId,
  onSelectGame,
  myRank,
  myPoints,
  leaderboard,
  loading = false,
}: TopViewProps) {
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (!pickerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPickerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pickerOpen]);

  const entries = leaderboard.slice(0, 15);
  const first = entries[0] || null;
  const second = entries[1] || null;
  const third = entries[2] || null;
  const rest = entries.slice(3);

  const selectedGame =
    selectedGameId === "all"
      ? null
      : MINI_GAMES.find((g) => g.id === selectedGameId) || null;
  const filterLabel = selectedGame ? selectedGame.title[lang] : t.allFilter;

  const initials = (name: string) => name.trim().slice(0, 1).toUpperCase() || "?";

  const winsLabel = (count: number) => {
    if (lang === "ar") {
      if (count === 1) return "نقطة فوز";
      if (count === 2) return "نقطتا فوز";
      if (count >= 3 && count <= 10) return "نقاط فوز";
      return "نقطة فوز";
    }
    return count === 1 ? "win" : "wins";
  };

  return (
    <div className="space-y-4 pb-28">
      {/* Header */}
      <header className="flex items-center justify-between gap-4 pt-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
            {t.topTitle}
          </h1>
          <p className="mt-1.5 truncate text-xs font-medium text-slate-500 dark:text-violet-200/65">
            {selectedGame
              ? lang === "ar"
                ? `متصدري ${selectedGame.title[lang]} · أول 15`
                : `Top 15 · ${selectedGame.title[lang]}`
              : lang === "ar"
                ? "نقاط الفوز في كل الألعاب · أول 15"
                : "Total Win Points · Top 15"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="inline-flex h-10 max-w-[55%] shrink-0 cursor-pointer items-center gap-2 rounded-full border border-violet-200 bg-white px-4 text-xs font-bold text-slate-800 transition hover:bg-violet-50 active:scale-95 dark:border-[#342764] dark:bg-[#191233] dark:text-violet-100 dark:hover:bg-[#231947]"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-violet-400" />
          <span className="truncate">{filterLabel}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-violet-400/80" />
        </button>
      </header>

      {/* Personal Status Bar */}
      <div className="rounded-2xl border border-violet-200/80 bg-white/95 px-4 py-3 text-center text-sm font-medium text-slate-600 dark:border-[#30245c] dark:bg-[#191233]/95 dark:text-violet-100/80">
        {myPoints > 0 && myRank ? (
          <span className="tabular-nums">
            {t.yourRankLabel}:{" "}
            <strong className="text-violet-600 dark:text-violet-300">#{myRank}</strong>
            {" · "}
            <strong className="text-slate-900 dark:text-white">{myPoints}</strong>{" "}
            {winsLabel(myPoints)}
          </span>
        ) : (
          <span>
            {lang === "ar"
              ? selectedGame
                ? `لا توجد لديك انتصارات في ${selectedGame.title[lang]} بعد`
                : t.noSeasonPoints
              : t.noSeasonPoints}
          </span>
        )}
      </div>

      {/* Podium & Top 15 */}
      {loading && entries.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-3xl border border-violet-200/80 bg-white/95 px-6 py-12 text-center dark:border-[#30245c] dark:bg-[#191233]/95">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-violet-400 border-t-transparent" />
        </section>
      ) : entries.length > 0 ? (
        <>
          <section className="grid grid-cols-3 items-end gap-2.5 pt-2">
            {/* 2nd Place */}
            <div className="flex flex-col items-center rounded-3xl border border-violet-200/80 bg-white/95 px-2.5 py-4 dark:border-[#30245c] dark:bg-[#191233]/95">
              <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-violet-100 text-lg font-extrabold text-violet-700 ring-2 ring-slate-300 dark:bg-[#2a1f52] dark:text-white dark:ring-slate-400/50">
                {second?.avatarUrl ? <img src={second.avatarUrl} alt="" className="h-full w-full object-cover" /> : second ? initials(second.name) : "—"}
              </div>
              <span className="mt-2 text-[11px] font-bold text-slate-400 tabular-nums">#2</span>
              <p className="mt-0.5 max-w-full truncate text-xs font-bold text-slate-900 dark:text-white">
                {second ? second.name : "—"}
              </p>
              <p className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                {second ? second.points : 0}
              </p>
              {second && (
                <span className="text-[10px] font-medium text-slate-500 dark:text-violet-200/60">
                  {winsLabel(second.points)}
                </span>
              )}
            </div>

            {/* 1st Place */}
            <div className="flex flex-col items-center rounded-3xl border border-violet-400/50 bg-white px-2.5 py-6 shadow-sm dark:border-violet-400/50 dark:bg-[#23194a] dark:shadow-none">
              <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-violet-500/15 text-xl font-extrabold text-violet-600 ring-2 ring-violet-400 dark:text-violet-200">
                {first?.avatarUrl ? <img src={first.avatarUrl} alt="" className="h-full w-full object-cover" /> : first ? initials(first.name) : <Trophy className="h-7 w-7" />}
              </div>
              <span className="mt-2 text-xs font-extrabold text-violet-600 dark:text-violet-300 tabular-nums">
                #1
              </span>
              <p className="mt-0.5 max-w-full truncate text-sm font-extrabold text-slate-900 dark:text-white">
                {first ? first.name : "—"}
              </p>
              <p className="mt-1 text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                {first ? first.points : 0}
              </p>
              {first && (
                <span className="text-[10px] font-semibold text-violet-600/80 dark:text-violet-300/80">
                  {winsLabel(first.points)}
                </span>
              )}
            </div>

            {/* 3rd Place */}
            <div className="flex flex-col items-center rounded-3xl border border-violet-200/80 bg-white/95 px-2.5 py-4 dark:border-[#30245c] dark:bg-[#191233]/95">
              <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-violet-100 text-lg font-extrabold text-violet-700 ring-2 ring-amber-500/50 dark:bg-[#2a1f52] dark:text-white dark:ring-amber-400/50">
                {third?.avatarUrl ? <img src={third.avatarUrl} alt="" className="h-full w-full object-cover" /> : third ? initials(third.name) : "—"}
              </div>
              <span className="mt-2 text-[11px] font-bold text-slate-400 tabular-nums">#3</span>
              <p className="mt-0.5 max-w-full truncate text-xs font-bold text-slate-900 dark:text-white">
                {third ? third.name : "—"}
              </p>
              <p className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                {third ? third.points : 0}
              </p>
              {third && (
                <span className="text-[10px] font-medium text-slate-500 dark:text-violet-200/60">
                  {winsLabel(third.points)}
                </span>
              )}
            </div>
          </section>

          {/* Ranks 4–15 */}
          {rest.length > 0 && (
            <section className="space-y-2.5 pt-1">
              {rest.map((entry) => (
                <div
                  key={entry.userId}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-violet-200/80 bg-white/95 px-4 py-3 dark:border-[#30245c] dark:bg-[#191233]/95"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xs font-extrabold text-violet-700 dark:bg-[#2a1f52] dark:text-violet-100 tabular-nums">
                      {entry.rank}
                    </span>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-50 text-violet-400 dark:bg-[#120d26] dark:text-violet-300/70">
                      <User className="h-5 w-5" />
                    </div>
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {entry.name}
                    </p>
                  </div>
                  <div className="shrink-0 text-end tabular-nums">
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {entry.points}
                    </span>
                    <span className="ms-1 text-[11px] font-medium text-slate-500 dark:text-violet-200/60">
                      {winsLabel(entry.points)}
                    </span>
                  </div>
                </div>
              ))}
            </section>
          )}
        </>
      ) : (
        <section className="flex flex-col items-center justify-center rounded-3xl border border-violet-200/80 bg-white/95 px-6 py-12 text-center dark:border-[#30245c] dark:bg-[#191233]/95">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-violet-100 text-violet-600 dark:bg-[#2a1f52] dark:text-violet-300">
            <Trophy className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-base font-extrabold text-slate-900 dark:text-white">
            {t.emptyLeaderboardTitle}
          </h2>
          <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-violet-200/65">
            {t.emptyLeaderboardDesc}
          </p>
        </section>
      )}

      {/* Game Picker Bottom Sheet */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setPickerOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="flex max-h-[82dvh] w-full max-w-xl flex-col rounded-t-3xl border border-violet-200 bg-white p-5 shadow-2xl dark:border-[#342764] dark:bg-[#191233] sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-violet-200 dark:bg-violet-800 sm:hidden" />

            <div className="flex items-center justify-between gap-3 pb-3">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {t.allFilter}
              </h2>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label={t.close}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-violet-100 text-violet-700 transition hover:bg-violet-200 dark:bg-[#2a1f52] dark:text-violet-200 dark:hover:bg-[#362768]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-2 pe-1">
              {/* All Games option */}
              <button
                type="button"
                onClick={() => {
                  onSelectGame("all");
                  setPickerOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-start transition ${
                  selectedGameId === "all"
                    ? "border-violet-500 bg-violet-500/12 text-violet-900 dark:border-violet-400 dark:bg-violet-500/20 dark:text-white"
                    : "border-violet-200/70 bg-violet-50/40 text-slate-800 hover:bg-violet-100/70 dark:border-[#2e2258] dark:bg-[#120d26] dark:text-violet-100 dark:hover:bg-[#221944]"
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-16 shrink-0 items-center justify-center rounded-xl bg-violet-600/15 text-violet-600 dark:bg-violet-500/25 dark:text-violet-300">
                    <Trophy className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold">{t.allFilter}</p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-violet-200/65">
                      {lang === "ar"
                        ? "مجموع نقاط الفوز في كل الألعاب"
                        : "Combined wins across all games"}
                    </p>
                  </div>
                </div>
                {selectedGameId === "all" && (
                  <Check className="h-5 w-5 shrink-0 text-violet-600 dark:text-violet-300" />
                )}
              </button>

              {/* All 13 mini-games */}
              {MINI_GAMES.map((game) => {
                const active = selectedGameId === game.id;
                return (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => {
                      onSelectGame(game.id);
                      setPickerOpen(false);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-start transition ${
                      active
                        ? "border-violet-500 bg-violet-500/12 text-violet-900 dark:border-violet-400 dark:bg-violet-500/20 dark:text-white"
                        : "border-violet-200/70 bg-violet-50/40 text-slate-800 hover:bg-violet-100/70 dark:border-[#2e2258] dark:bg-[#120d26] dark:text-violet-100 dark:hover:bg-[#221944]"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="h-10 w-16 shrink-0 overflow-hidden rounded-xl">
                        <GameCover gameId={game.id} />
                      </div>
                      <p className="truncate text-sm font-bold">{game.title[lang]}</p>
                    </div>
                    {active && (
                      <Check className="h-5 w-5 shrink-0 text-violet-600 dark:text-violet-300" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

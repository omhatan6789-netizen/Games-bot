import { useEffect } from "react";
import { X } from "lucide-react";
import type { TranslationDict } from "./i18n";
import type { SheetKey } from "./types";

interface ActionSheetProps {
  sheet: SheetKey;
  t: TranslationDict;
  onClose: () => void;
}

export function ActionSheet({ sheet, t, onClose }: ActionSheetProps) {
  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet, onClose]);

  if (!sheet) return null;

  const titleMap: Record<Exclude<SheetKey, null>, string> = {
    random: t.randomOpponent,
    giveaways: t.giveaways,
    frames: t.framesAndLook,
    friends: t.friends,
    groups: t.myGroups,
    invites: t.myInvites,
    gifts: t.gifts,
    top_filter: t.allFilter,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-xl rounded-t-3xl border border-violet-200 bg-white p-5 shadow-2xl dark:border-[#342764] dark:bg-[#191233] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-violet-200 dark:bg-violet-800 sm:hidden" />

        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
            {titleMap[sheet]}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-violet-100 text-violet-700 transition hover:bg-violet-200 dark:bg-[#2a1f52] dark:text-violet-200 dark:hover:bg-[#362768]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-2xl border border-violet-200/80 bg-violet-50/80 p-5 text-center dark:border-[#2e2258] dark:bg-[#120d26]">
          <p className="text-sm text-slate-600 dark:text-violet-100/80">
            {t.noItemsYet}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-4 h-11 w-full cursor-pointer rounded-2xl bg-violet-500 text-sm font-extrabold text-white transition hover:bg-violet-400 active:scale-[0.98]"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}

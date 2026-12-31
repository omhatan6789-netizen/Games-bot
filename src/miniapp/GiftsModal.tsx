import { useEffect, useState } from "react";
import { Film, Gift, Loader2, X } from "lucide-react";
import { POOL_CUES } from "../games/pool/game/poolCues";
import { CuePreview } from "./CuePreview";
import { PlayerAvatar } from "./PlayerAvatar";
import { getCardById, getDiscById, getFrameById } from "./shopCatalog";
import type { GiftEntry, TelegramUserInfo } from "./types";

interface GiftsModalProps {
  open: boolean;
  user: TelegramUserInfo | null;
  onClose: () => void;
}

function formatGiftDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("ar-SA", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function GiftsModal({ open, user, onClose }: GiftsModalProps) {
  const [gifts, setGifts] = useState<GiftEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const initData = window.Telegram?.WebApp?.initData || "";
    if (!initData) {
      setGifts([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch("/api/miniapp/gifts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ initData }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; gifts?: GiftEntry[] } | null) => {
        if (cancelled) return;
        setGifts(data?.ok && Array.isArray(data.gifts) ? data.gifts : []);
      })
      .catch(() => {
        if (!cancelled) setGifts([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="flex max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-violet-200 bg-white shadow-2xl dark:border-[#3a2c6f] dark:bg-[#191233] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-violet-200/70 px-5 py-4 dark:border-[#2e2258]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-fuchsia-500/15 text-fuchsia-600 dark:bg-fuchsia-500/20 dark:text-fuchsia-300">
              <Gift className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                الهدايا
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-violet-200/65">
                الهدايا التي وصلتك مضافة تلقائياً لمقتنياتك
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-violet-100 text-violet-700 hover:bg-violet-200 dark:bg-[#2a1f52] dark:text-violet-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-violet-500">
              <Loader2 className="h-7 w-7 animate-spin" />
              <span className="mt-2 text-xs font-bold">جاري تحميل الهدايا...</span>
            </div>
          ) : gifts.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-violet-200/70 bg-violet-50/70 px-5 py-12 text-center dark:border-[#2e2258] dark:bg-[#120d26]">
              <Gift className="h-10 w-10 text-violet-400/70" />
              <p className="mt-3 text-sm font-extrabold text-slate-800 dark:text-white">
                لا توجد هدايا حالياً
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-violet-200/60">
                عندما يهديك أحد إطاراً أو قرصاً أو عصا بلياردو ستظهر هنا فوراً.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {gifts.map((gift) => {
                const frame = gift.kind === "frame" ? getFrameById(gift.itemId) : null;
                const disc = gift.kind === "disc" ? getDiscById(gift.itemId) : null;
                const card = gift.kind === "card" ? getCardById(gift.itemId) : null;
                const cue =
                  gift.kind === "cue"
                    ? POOL_CUES.find((c) => c.id === gift.itemId) || null
                    : null;
                const kindLabel =
                  gift.kind === "frame"
                    ? "إطار أفاتار"
                    : gift.kind === "disc"
                      ? "قرص كونكت فور"
                      : gift.kind === "card"
                        ? "بطاقة تطابق"
                        : gift.kind === "media"
                          ? "اشتراك الخلفيات والفيديو"
                          : "عصا بلياردو";

                return (
                  <div
                    key={gift.id}
                    className="flex items-center gap-3 rounded-2xl border border-violet-200/75 bg-violet-50/60 p-3 dark:border-[#32265e] dark:bg-[#120d26]"
                  >
                    <div
                      className={`flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl p-1 ring-1 ring-white/10 ${
                        gift.kind === "media"
                          ? "bg-gradient-to-br from-violet-600 via-purple-700 to-fuchsia-600"
                          : "bg-gradient-to-b from-[#231947] to-[#120d26]"
                      }`}
                    >
                      {frame ? (
                        <PlayerAvatar
                          name={user?.first_name || "أنت"}
                          photoUrl={user?.photo_url}
                          frameId={frame.id}
                          size="md"
                          className="!h-14 !w-14"
                        />
                      ) : disc ? (
                        <img
                          src={disc.image}
                          alt={disc.name}
                          className="h-12 w-12 rounded-full object-cover shadow-md"
                        />
                      ) : card ? (
                        <img
                          src={card.image}
                          alt={card.name}
                          className="h-14 w-10 rounded-md object-cover shadow-md"
                        />
                      ) : gift.kind === "media" ? (
                        <Film className="h-7 w-7 text-amber-200" />
                      ) : cue ? (
                        <div className="flex w-full items-center justify-center px-1">
                          <CuePreview cue={cue} size="sm" />
                        </div>
                      ) : (
                        <Gift className="h-6 w-6 text-violet-300" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-black text-slate-900 dark:text-white">
                          {gift.itemName}
                        </span>
                        <span className="shrink-0 rounded-full bg-fuchsia-500/15 px-2 py-0.5 text-[10px] font-bold text-fuchsia-600 dark:text-fuchsia-300">
                          {kindLabel}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs font-bold text-violet-700 dark:text-violet-300">
                        من: {gift.senderName}
                        {gift.senderUsername ? ` (@${gift.senderUsername})` : ""}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-500 dark:text-violet-200/55">
                        {formatGiftDate(gift.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { Coins, Minus, Plus, Star, X } from "lucide-react";
import {
  STARS_MAX_COINS,
  STARS_MIN_COINS,
  STARS_STEP_COINS,
  coinsToStars,
} from "./shopCatalog";

import type { WalletState } from "./types";

const PRESET_AMOUNTS = [50, 100, 200, 300, 400, 500, 600, 700, 800];

interface BuyCoinsModalProps {
  open: boolean;
  currentCoins: number;
  isInfinite?: boolean;
  botUsername: string | null;
  onClose: () => void;
  onCoinsAdded: (coins: number) => void;
  onWalletUpdated?: (wallet: WalletState) => void;
  onToast: (msg: string) => void;
}

export function BuyCoinsModal({
  open,
  currentCoins,
  isInfinite = false,
  botUsername,
  onClose,
  onCoinsAdded,
  onWalletUpdated,
  onToast,
}: BuyCoinsModalProps) {
  const [coins, setCoins] = useState(500);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const stars = coinsToStars(coins);

  const adjustCoins = (delta: number) => {
    setCoins((prev) =>
      Math.max(STARS_MIN_COINS, Math.min(STARS_MAX_COINS, prev + delta))
    );
  };

  const handlePurchase = async () => {
    setLoading(true);
    setErrorMsg(null);
    const tg = window.Telegram?.WebApp;

    try {
      const res = await fetch("/api/stars/create-invoice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          coins,
          initData: tg?.initData || "",
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        invoiceLink?: string;
        nonce?: string;
        stars?: number;
        coins?: number;
        error?: string;
      };

      if (!res.ok || !data?.ok || !data.invoiceLink) {
        setErrorMsg(
          data?.error ||
            "تأكد من إضافة توكن البوت (BOT_TOKEN) في إعدادات السيرفر لتفعيل الدفع بنجوم تيليجرام."
        );
        setLoading(false);
        return;
      }

      if (tg?.openInvoice && tg.isVersionAtLeast?.("6.1")) {
        tg.openInvoice(data.invoiceLink, async (status) => {
          if (status === "paid") {
            let confirmedCoins = 0;
            let updatedWallet: WalletState | null = null;
            for (let attempt = 0; attempt < 15; attempt++) {
              try {
                if (data.nonce) {
                  const vRes = await fetch("/api/stars/verify-payment", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({
                      nonce: data.nonce,
                      initData: tg?.initData || "",
                    }),
                  });
                  const vData = (await vRes.json()) as {
                    ok?: boolean;
                    confirmed?: boolean;
                    coins?: number;
                    wallet?: WalletState | null;
                  };
                  if (vData?.confirmed && vData.coins) {
                    confirmedCoins = vData.coins;
                    updatedWallet = vData.wallet || null;
                    break;
                  }
                }
              } catch {}
              await new Promise((r) => window.setTimeout(r, 800));
            }
            setLoading(false);
            if (confirmedCoins > 0) {
              if (updatedWallet && onWalletUpdated) {
                onWalletUpdated(updatedWallet);
              } else {
                onCoinsAdded(confirmedCoins);
              }
              tg.HapticFeedback?.notificationOccurred?.("success");
              onToast(`تم شراء ${confirmedCoins} عملة بنجاح!`);
              onClose();
            } else {
              onToast("تم الدفع بنجاح — سيُضاف رصيدك فور تأكيد البوت.");
              onClose();
            }
          } else if (status === "cancelled") {
            setLoading(false);
            onToast("تم إلغاء عملية الشراء");
          } else if (status === "failed") {
            setLoading(false);
            setErrorMsg("فشلت عملية الدفع، يرجى المحاولة مرة أخرى.");
          } else {
            setLoading(false);
          }
        });
        return;
      }

      // Fallback when opened outside Telegram Mini App container
      setLoading(false);
      setErrorMsg(
        "افتح التطبيق من داخل تيليجرام لإتمام الدفع المباشر بنجوم تيليجرام."
      );
    } catch {
      setLoading(false);
      setErrorMsg("تعذّر الاتصال بالسيرفر، حاول مجدداً.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md rounded-t-3xl border border-violet-200 bg-white p-5 shadow-2xl dark:border-[#3a2c6f] dark:bg-[#191233] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-violet-200 dark:bg-violet-800 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-500 dark:text-amber-300">
              <Star className="h-5 w-5 fill-current" />
            </span>
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white leading-tight">
                شراء العملات بالنجوم
              </h2>
              <p className="text-xs text-slate-500 dark:text-violet-200/65">
                العرض الخاص: 50 عملة بنجمة واحدة
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-violet-100 text-violet-700 hover:bg-violet-200 dark:bg-[#2a1f52] dark:text-violet-200"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Current balance */}
        <div className="mt-4 flex items-center justify-between rounded-2xl bg-violet-50 px-4 py-2.5 text-sm font-bold dark:bg-[#120d26]">
          <span className="text-slate-600 dark:text-violet-200/75">رصيدك الحالي</span>
          <span className="flex items-center gap-1.5 font-extrabold text-amber-500 dark:text-amber-300 tabular-nums">
            <Coins className="h-4 w-4" />
            {isInfinite ? "♾️" : currentCoins}
          </span>
        </div>

        {/* Preset options 100..800 */}
        <div className="mt-4 grid grid-cols-4 gap-2">
          {PRESET_AMOUNTS.map((amt) => {
            const active = coins === amt;
            const amtStars = coinsToStars(amt);
            return (
              <button
                key={amt}
                type="button"
                onClick={() => setCoins(amt)}
                className={`relative flex cursor-pointer flex-col items-center rounded-2xl border px-2 py-2.5 transition active:scale-95 ${
                  active
                    ? "border-amber-400 bg-amber-400/15 ring-1 ring-amber-300"
                    : "border-violet-200/80 bg-violet-50/50 hover:border-violet-300 dark:border-[#30245c] dark:bg-[#120d26]"
                }`}
              >
                {amt === 50 && (
                  <span className="absolute -top-2 rounded-full bg-violet-500 px-1.5 py-0.5 text-[9px] font-black text-white">
                    عرض خاص
                  </span>
                )}
                <span className="text-sm font-black text-slate-900 dark:text-white tabular-nums">
                  {amt}
                </span>
                <span className="mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-500 dark:text-amber-300 tabular-nums">
                  <Star className="h-2.5 w-2.5 fill-current" />
                  {amtStars}
                </span>
              </button>
            );
          })}
        </div>

        {/* Custom quantity slider + stepper (100 to 800, step 25 = 1 star) */}
        <div className="mt-4 rounded-2xl border border-violet-200/80 bg-violet-50/60 p-4 dark:border-[#30245c] dark:bg-[#120d26]">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => adjustCoins(-STARS_STEP_COINS)}
              disabled={coins <= STARS_MIN_COINS}
              aria-label="إنقاص الكمية"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white text-violet-700 shadow-sm transition active:scale-95 disabled:opacity-40 dark:bg-[#231947] dark:text-violet-100"
            >
              <Minus className="h-4 w-4" />
            </button>

            <div className="text-center">
              <div className="flex items-center justify-center gap-1.5 text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                <Coins className="h-5 w-5 text-amber-400" />
                <span>{coins}</span>
              </div>
              <p className="mt-0.5 flex items-center justify-center gap-1 text-xs font-extrabold text-amber-500 dark:text-amber-300 tabular-nums">
                <Star className="h-3.5 w-3.5 fill-current" />
                <span>{stars} نجمة</span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => adjustCoins(STARS_STEP_COINS)}
              disabled={coins >= STARS_MAX_COINS}
              aria-label="زيادة الكمية"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white text-violet-700 shadow-sm transition active:scale-95 disabled:opacity-40 dark:bg-[#231947] dark:text-violet-100"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <input
            type="range"
            min={STARS_MIN_COINS}
            max={STARS_MAX_COINS}
            step={STARS_STEP_COINS}
            value={coins}
            onChange={(e) => setCoins(Number(e.target.value))}
            className="mt-3.5 h-2 w-full cursor-pointer appearance-none rounded-full bg-violet-200 accent-violet-500 dark:bg-[#2a1f52] dark:accent-amber-400"
            aria-label="تحديد كمية العملات"
          />
          <div className="mt-1 flex justify-between text-[10px] font-bold text-slate-400 dark:text-violet-300/60 tabular-nums">
            <span>{STARS_MIN_COINS}</span>
            <span>{STARS_MAX_COINS}</span>
          </div>
        </div>

        {botUsername && (
          <p className="mt-3 text-center text-[11px] font-medium text-slate-500 dark:text-violet-200/65">
            تُضاف العملات لرصيدك بعد تأكيد الدفع، والنجوم تصل إلى البوت @{botUsername}
          </p>
        )}

        {errorMsg && (
          <div className="mt-3 rounded-xl border border-rose-300/40 bg-rose-500/10 px-3 py-2 text-center text-xs font-bold text-rose-600 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={handlePurchase}
          className="mt-4 flex h-13 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-amber-300 via-amber-400 to-yellow-300 text-base font-black text-amber-950 shadow-lg transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
        >
          <Star className="h-5 w-5 fill-amber-950" />
          <span className="tabular-nums">
            {loading ? "جاري تجهيز الفاتورة..." : `شراء بـ ${stars} نجمة`}
          </span>
        </button>
      </div>
    </div>
  );
}

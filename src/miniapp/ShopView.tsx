import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Film,
  Flame,
  Gift,
  Loader2,
  Plus,
  Search,
  X,
} from "lucide-react";
import {
  POOL_CUES,
  drawCueStickCanvas,
  type PoolCueSpec,
} from "../games/pool/game/poolCues";
import { POOL_CUE_SPRITE_URLS } from "../games/pool/game/poolCueSprites";
import { CuePreview } from "./CuePreview";
import type { TranslationDict } from "./i18n";
import { PlayerAvatar } from "./PlayerAvatar";
import {
  DEFAULT_CARD_ID,
  SHOP_CARDS,
  SHOP_DISCS,
  SHOP_FRAMES,
  getCardById,
  type ShopCardItem,
  type ShopCategory,
  type ShopDiscItem,
  type ShopFrameItem,
  type ShopState,
} from "./shopCatalog";
import type { TelegramUserInfo, WalletState } from "./types";

interface ShopViewProps {
  t: TranslationDict;
  user: TelegramUserInfo | null;
  shopState: ShopState;
  onBuyFrame: (frame: ShopFrameItem) => boolean;
  onEquipFrame: (frameId: string | null) => void;
  onBuyDisc: (disc: ShopDiscItem) => boolean;
  onEquipDisc: (discId: string | null) => void;
  onBuyCard: (card: ShopCardItem) => boolean;
  onEquipCard: (cardId: string) => void;
  onBuyCue: (cue: PoolCueSpec) => boolean;
  onEquipCue: (cueId: string) => void;
  onOpenBuyCoins: () => void;
  onUnlockMedia?: () => Promise<boolean>;
  onWalletUpdated?: (wallet: WalletState) => void;
  onToast: (msg: string) => void;
}

const MEDIA_PACKAGE_ITEM = {
  id: "media_unlock" as const,
  name: "حزمة الخلفيات والفيديو",
  price: 70,
};

type SelectedItem =
  | { kind: "frame"; item: ShopFrameItem }
  | { kind: "disc"; item: ShopDiscItem }
  | { kind: "card"; item: ShopCardItem }
  | { kind: "cue"; item: PoolCueSpec }
  | { kind: "media"; item: typeof MEDIA_PACKAGE_ITEM }
  | null;

const SHOP_POOL_CUES: PoolCueSpec[] = POOL_CUES.filter((c) => c.id !== "basic");
const SHOP_PAID_CARDS: ShopCardItem[] = SHOP_CARDS.filter((c) => !c.isDefault);

const CATEGORIES: Array<{ id: ShopCategory; label: string }> = [
  { id: "all", label: "الكل" },
  { id: "frames", label: "فريمات" },
  { id: "connect4", label: "كونكت فور" },
  { id: "pool", label: "بلياردو" },
  { id: "cards", label: "البطاقات" },
];

async function buildGiftPreviewDataUrl(selected: SelectedItem): Promise<string | null> {
  if (!selected || selected.kind === "media") return null;
  try {
    if (selected.kind === "cue") {
      const spriteUrl = POOL_CUE_SPRITE_URLS[selected.item.id];
      if (!spriteUrl) {
        const canvas = document.createElement("canvas");
        canvas.width = 480;
        canvas.height = 180;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;
        const grad = ctx.createRadialGradient(240, 90, 10, 240, 90, 260);
        grad.addColorStop(0, `${selected.item.accentColor}66`);
        grad.addColorStop(1, "#0e0a1f");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 480, 180);
        ctx.save();
        ctx.translate(30, 90);
        drawCueStickCanvas(ctx, selected.item, 0, 420);
        ctx.restore();
        return canvas.toDataURL("image/png");
      }
      const res = await fetch(spriteUrl);
      if (!res.ok) return null;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      try {
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error("img"));
          img.src = url;
        });
        const canvas = document.createElement("canvas");
        canvas.width = 480;
        canvas.height = 200;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;
        ctx.fillStyle = "#120d26";
        ctx.fillRect(0, 0, 480, 200);
        const scale = Math.min(440 / img.width, 160 / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (480 - w) / 2, (200 - h) / 2, w, h);
        return canvas.toDataURL("image/jpeg", 0.86);
      } finally {
        URL.revokeObjectURL(url);
      }
    }

    const src = selected.item.image;
    const res = await fetch(src);
    if (!res.ok) return null;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("img"));
        img.src = url;
      });
      const size = 320;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.fillStyle = "#120d26";
      ctx.fillRect(0, 0, size, size);
      const scale = Math.min(size / img.width, size / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      return canvas.toDataURL("image/jpeg", 0.85);
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return null;
  }
}

function formatCountdown(secondsLeft: number): string {
  const safe = Math.max(0, secondsLeft);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

interface SmoothCarouselProps {
  title: string;
  count: number;
  children: ReactNode;
}

function SmoothCarousel({ title, count, children }: SmoothCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    startScrollLeft: 0,
    lastX: 0,
    lastTime: 0,
    velocity: 0,
  });
  const suppressClickRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  const updateScrollBounds = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const max = Math.max(0, el.scrollWidth - el.clientWidth);
    if (max <= 2) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const isRtl = window.getComputedStyle(el).direction === "rtl";
    if (isRtl) {
      const distFromStart = Math.abs(el.scrollLeft);
      setCanScrollRight(distFromStart > 4);
      setCanScrollLeft(distFromStart < max - 4);
    } else {
      setCanScrollLeft(el.scrollLeft > 4);
      setCanScrollRight(el.scrollLeft < max - 4);
    }
  }, []);

  useEffect(() => {
    updateScrollBounds();
    const el = scrollerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => updateScrollBounds());
    ro.observe(el);
    window.addEventListener("resize", updateScrollBounds);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateScrollBounds);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [updateScrollBounds, count]);

  const stopMomentum = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const handleScrollBy = (direction: "left" | "right") => {
    const el = scrollerRef.current;
    if (!el) return;
    stopMomentum();
    const step = Math.max(240, Math.round(el.clientWidth * 0.72));
    el.scrollBy({
      left: direction === "left" ? -step : step,
      behavior: "smooth",
    });
  };

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const el = scrollerRef.current;
      if (!el) return;
      const dx = e.clientX - dragRef.current.startX;
      if (!dragRef.current.moved && Math.abs(dx) > 5) {
        dragRef.current.moved = true;
        setIsDragging(true);
      }
      if (!dragRef.current.moved) return;

      e.preventDefault();
      el.scrollLeft = dragRef.current.startScrollLeft - dx;
      const now = performance.now();
      const dt = Math.max(8, now - dragRef.current.lastTime);
      const vx = (e.clientX - dragRef.current.lastX) / dt;
      dragRef.current.velocity = dragRef.current.velocity * 0.4 + vx * 0.6;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastTime = now;
    };

    const handlePointerUp = () => {
      if (!dragRef.current.active) return;
      const wasMoved = dragRef.current.moved;
      const velocityPxPerMs = dragRef.current.velocity;
      dragRef.current.active = false;
      dragRef.current.moved = false;
      setIsDragging(false);

      if (wasMoved) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);

        const el = scrollerRef.current;
        if (el && Math.abs(velocityPxPerMs) > 0.08) {
          let v = -velocityPxPerMs * 16;
          const glide = () => {
            if (!scrollerRef.current || Math.abs(v) < 0.35) {
              rafRef.current = null;
              return;
            }
            scrollerRef.current.scrollLeft += v;
            v *= 0.92;
            rafRef.current = requestAnimationFrame(glide);
          };
          rafRef.current = requestAnimationFrame(glide);
        }
      }
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: false });
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Let touch devices use native 120Hz inertial scrolling without interference.
    if (e.pointerType === "touch" || e.button !== 0) return;
    const el = scrollerRef.current;
    if (!el) return;
    stopMomentum();
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      lastX: e.clientX,
      lastTime: performance.now(),
      velocity: 0,
    };
  };

  return (
    <section className="space-y-3 pt-1">
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <h3 className="text-xl font-black text-slate-900 dark:text-white">
            {title}
          </h3>
          <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-extrabold text-violet-600 tabular-nums dark:bg-[#241a4a] dark:text-violet-300">
            {count}
          </span>
        </div>

        {(canScrollLeft || canScrollRight) && (
          <div dir="ltr" className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleScrollBy("left")}
              disabled={!canScrollLeft}
              aria-label="التمرير لليسار"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-violet-200/80 bg-white text-slate-700 shadow-xs transition hover:bg-violet-50 active:scale-90 disabled:cursor-default disabled:opacity-35 dark:border-[#342764] dark:bg-[#191233] dark:text-violet-100 dark:hover:bg-[#241a4a]"
            >
              <ChevronLeft className="h-4 w-4 stroke-[2.6]" />
            </button>
            <button
              type="button"
              onClick={() => handleScrollBy("right")}
              disabled={!canScrollRight}
              aria-label="التمرير لليمين"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-violet-200/80 bg-white text-slate-700 shadow-xs transition hover:bg-violet-50 active:scale-90 disabled:cursor-default disabled:opacity-35 dark:border-[#342764] dark:bg-[#191233] dark:text-violet-100 dark:hover:bg-[#241a4a]"
            >
              <ChevronRight className="h-4 w-4 stroke-[2.6]" />
            </button>
          </div>
        )}
      </div>

      <div className="relative -mx-4">
        {/* Subtle edge fades signaling more items */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-[#f4f1fb] to-transparent transition-opacity duration-200 dark:from-[#0d091c] ${
            canScrollLeft ? "opacity-100" : "opacity-0"
          }`}
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-[#f4f1fb] to-transparent transition-opacity duration-200 dark:from-[#0d091c] ${
            canScrollRight ? "opacity-100" : "opacity-0"
          }`}
        />

        <div
          ref={scrollerRef}
          onScroll={updateScrollBounds}
          onPointerDown={handlePointerDown}
          onClickCapture={(e) => {
            if (suppressClickRef.current) {
              e.preventDefault();
              e.stopPropagation();
              suppressClickRef.current = false;
            }
          }}
          className={`no-scrollbar flex select-none gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 [-webkit-overflow-scrolling:touch] [touch-action:pan-x_pan-y] ${
            isDragging ? "cursor-grabbing" : "cursor-grab"
          }`}
        >
          {children}
          {/* Trailing spacer prevents WebKit/Blink flex end-padding clipping */}
          <div className="w-2 shrink-0" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}

export function ShopView({
  t,
  user,
  shopState,
  onBuyFrame,
  onEquipFrame,
  onBuyDisc,
  onEquipDisc,
  onBuyCard,
  onEquipCard,
  onBuyCue,
  onEquipCue,
  onOpenBuyCoins,
  onUnlockMedia,
  onWalletUpdated,
  onToast,
}: ShopViewProps) {
  const [category, setCategory] = useState<ShopCategory>("all");
  const [selected, setSelected] = useState<SelectedItem>(null);
  const [giftMode, setGiftMode] = useState(false);
  const [giftQuery, setGiftQuery] = useState("");
  const [giftLookingUp, setGiftLookingUp] = useState(false);
  const [giftSending, setGiftSending] = useState(false);
  const [giftError, setGiftError] = useState<string | null>(null);
  const [giftBlockedReason, setGiftBlockedReason] = useState<string | null>(null);
  const [mediaUnlocking, setMediaUnlocking] = useState(false);
  const [giftRecipient, setGiftRecipient] = useState<{
    userId: string;
    name: string;
    username: string | null;
    photoUrl: string | null;
  } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    return Math.max(60, Math.floor((midnight.getTime() - now.getTime()) / 1000));
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 86400));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const displayName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim() ||
    (user?.username ? `@${user.username}` : t.guestName);

  const ownedCards = Array.isArray(shopState.ownedCards)
    ? shopState.ownedCards
    : [DEFAULT_CARD_ID];
  const ownedCues = Array.isArray(shopState.ownedCues) ? shopState.ownedCues : ["basic"];

  const dailyOfferCard = getCardById("luffy_vintage");
  const isDailyOwned = ownedCards.includes(dailyOfferCard.id);
  const isDailyEquipped = shopState.equippedCardId === dailyOfferCard.id;

  const showFrames = category === "all" || category === "frames";
  const showCards = category === "all" || category === "cards";
  const showDiscs = category === "all" || category === "connect4";
  const showCues = category === "all" || category === "pool";
  const isInfinite = Boolean(shopState.isInfinite);

  const closeModal = () => {
    setSelected(null);
    setGiftMode(false);
    setGiftQuery("");
    setGiftRecipient(null);
    setGiftError(null);
    setGiftBlockedReason(null);
    setGiftLookingUp(false);
    setGiftSending(false);
  };

  const handleGiftLookup = async () => {
    const q = giftQuery.trim();
    if (!q) {
      setGiftError("اكتب آيدي الحساب أو اليوزر (@username)");
      return;
    }
    const initData = window.Telegram?.WebApp?.initData || "";
    if (!initData) {
      setGiftError("يرجى فتح المتجر من داخل تيليجرام لإرسال الهدايا.");
      return;
    }
    setGiftError(null);
    setGiftBlockedReason(null);
    setGiftRecipient(null);
    setGiftLookingUp(true);
    try {
      const res = await fetch("/api/miniapp/gift/lookup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          initData,
          query: q,
          kind: selected?.kind || undefined,
          itemId: selected?.item.id || undefined,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        alreadyOwned?: boolean;
        alreadyOwnedMessage?: string | null;
        recipient?: { userId: string; name: string; username: string | null; photoUrl: string | null };
      } | null;
      if (!res.ok || !data?.ok || !data.recipient) {
        setGiftError(data?.error || "تعذّر العثور على الحساب، تحقق من الآيدي أو اليوزر.");
        return;
      }
      if (user?.id && String(data.recipient.userId) === String(user.id)) {
        setGiftError("لا يمكنك إهداء نفسك، استخدم زر الشراء.");
        return;
      }
      setGiftRecipient(data.recipient);
      if (data.alreadyOwned) {
        setGiftBlockedReason(
          data.alreadyOwnedMessage || `${data.recipient.name} معه هذا الغرض بالفعل.`
        );
      }
    } catch {
      setGiftError("تعذّر الاتصال بالسيرفر حالياً.");
    } finally {
      setGiftLookingUp(false);
    }
  };

  const handleConfirmGift = async () => {
    if (!selected || !giftRecipient || giftSending || giftBlockedReason) return;
    const initData = window.Telegram?.WebApp?.initData || "";
    if (!initData) {
      setGiftError("يرجى فتح المتجر من داخل تيليجرام.");
      return;
    }
    setGiftError(null);
    setGiftSending(true);
    try {
      const previewDataUrl = await buildGiftPreviewDataUrl(selected);
      const itemName = selected.kind === "cue" ? selected.item.nameAr : selected.item.name;
      const res = await fetch("/api/miniapp/gift/send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          initData,
          recipientQuery: giftRecipient.userId,
          kind: selected.kind,
          itemId: selected.item.id,
          itemName,
          previewDataUrl,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        alreadyOwned?: boolean;
        wallet?: WalletState;
      } | null;
      if (!res.ok || !data?.ok) {
        const msg = data?.error || "تعذّر إرسال الهدية.";
        if (data?.alreadyOwned || res.status === 409) {
          setGiftBlockedReason(msg);
        } else {
          setGiftError(msg);
        }
        return;
      }
      if (data.wallet && onWalletUpdated) onWalletUpdated(data.wallet);
      onToast(`تم إهداء «${itemName}» إلى ${giftRecipient.name} بنجاح!`);
      closeModal();
    } catch {
      setGiftError("تعذّر إرسال الهدية حالياً.");
    } finally {
      setGiftSending(false);
    }
  };

  const handleConfirmPurchase = async () => {
    if (!selected) return;
    if (selected.kind === "media") {
      if (shopState.mediaUnlocked || isInfinite) {
        onToast("الحزمة مفعّلة لديك بالفعل مدى الحياة!");
        closeModal();
        return;
      }
      if (!onUnlockMedia || mediaUnlocking) return;
      setMediaUnlocking(true);
      try {
        const ok = await onUnlockMedia();
        if (ok) closeModal();
      } finally {
        setMediaUnlocking(false);
      }
      return;
    }
    if (selected.kind === "frame") {
      const f = selected.item;
      if (shopState.ownedFrames.includes(f.id)) {
        const next = shopState.equippedFrameId === f.id ? null : f.id;
        onEquipFrame(next);
        onToast(next ? `تم تفعيل إطار «${f.name}»` : `تم إزالة إطار «${f.name}»`);
        closeModal();
        return;
      }
      if (onBuyFrame(f)) {
        onToast(`مبروك! اشتريت وتفعّل إطار «${f.name}»`);
        closeModal();
      } else {
        onToast("رصيدك غير كافٍ لشراء هذا الإطار");
      }
    } else if (selected.kind === "disc") {
      const d = selected.item;
      if (shopState.ownedDiscs.includes(d.id)) {
        const next = shopState.equippedDiscId === d.id ? null : d.id;
        onEquipDisc(next);
        onToast(next ? `تم تفعيل قرص «${d.name}» لكونكت فور` : `تم العودة للقرص الافتراضي`);
        closeModal();
        return;
      }
      if (onBuyDisc(d)) {
        onToast(`مبروك! اشتريت وتفعّل قرص «${d.name}»`);
        closeModal();
      } else {
        onToast("رصيدك غير كافٍ لشراء هذا القرص");
      }
    } else if (selected.kind === "card") {
      const card = selected.item;
      if (ownedCards.includes(card.id)) {
        const next = shopState.equippedCardId === card.id ? DEFAULT_CARD_ID : card.id;
        onEquipCard(next);
        onToast(
          next === DEFAULT_CARD_ID
            ? "تم العودة لبطاقة القط الذهبي الأساسية"
            : `تم تفعيل بطاقة «${card.name}» (تظهر لك وحدك)`
        );
        closeModal();
        return;
      }
      if (onBuyCard(card)) {
        onToast(`مبروك! اشتريت وتفعّلت بطاقة «${card.name}» (تظهر لك وحدك)`);
        closeModal();
      } else {
        onToast("رصيدك غير كافٍ لشراء هذه البطاقة");
      }
    } else {
      const c = selected.item;
      if (ownedCues.includes(c.id)) {
        const next = shopState.equippedCueId === c.id ? "basic" : c.id;
        onEquipCue(next);
        onToast(next === "basic" ? "تم العودة للعصا الأساسية" : `تم تجهيز عصا «${c.nameAr}»`);
        closeModal();
        return;
      }
      if (onBuyCue(c)) {
        onToast(`مبروك! اشتريت وتجهّزت عصا «${c.nameAr}»`);
        closeModal();
      } else {
        onToast("رصيدك غير كافٍ لشراء هذه العصا");
      }
    }
  };

  return (
    <div className="space-y-4 pb-28">
      {/* Header matching video: title on start, coin pill with + on end */}
      <header className="flex items-center justify-between gap-3 pt-3">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
          {t.shopTitle}
        </h1>

        <button
          type="button"
          onClick={onOpenBuyCoins}
          className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-violet-200 bg-white px-2 ps-3.5 shadow-sm transition active:scale-95 dark:border-[#3c2d73] dark:bg-[#191233]"
        >
          <Coins className="h-5 w-5 text-amber-400" />
          <span className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
            {isInfinite ? "♾️" : shopState.coins}
          </span>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-500 text-white dark:bg-violet-500">
            <Plus className="h-4 w-4 stroke-[2.8]" />
          </span>
        </button>
      </header>

      {/* Featured Daily Offer Banner — Fiery Orange Striped Card */}
      <section className="loki-offer-stripes relative overflow-hidden rounded-[28px] p-5 text-white shadow-xl shadow-orange-950/35">
        <div className="flex items-center justify-between gap-3">
          {/* Text & CTA */}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1 text-[11px] font-extrabold tracking-wide backdrop-blur-xs">
              <Flame className="h-3.5 w-3.5 text-amber-200" />
              <span>عرض اليوم</span>
            </div>

            <h2 className="text-3xl font-black leading-tight drop-shadow-sm">
              بطاقة {dailyOfferCard.name}
            </h2>

            <div className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1 text-xs font-bold text-white/95 tabular-nums backdrop-blur-xs">
              <Clock className="h-3.5 w-3.5 text-amber-200" />
              <span>{formatCountdown(secondsLeft)}</span>
            </div>

            <div className="pt-1.5">
              <button
                type="button"
                onClick={() => setSelected({ kind: "card", item: dailyOfferCard })}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-2xl bg-amber-300 px-5 text-base font-black text-amber-950 shadow-lg shadow-black/20 transition hover:bg-amber-200 active:scale-95 tabular-nums"
              >
                {isDailyOwned ? (
                  <>
                    <Check className="h-4 w-4 stroke-[3]" />
                    <span>{isDailyEquipped ? "مُفعّلة" : "مملوكة"}</span>
                  </>
                ) : (
                  <>
                    <Coins className="h-5 w-5 text-amber-700" />
                    <span>{dailyOfferCard.price}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Daily Offer Luffy Card Pair Preview with bright yellow "جديد" badge on top */}
          <button
            type="button"
            onClick={() => setSelected({ kind: "card", item: dailyOfferCard })}
            className="relative flex h-36 w-36 shrink-0 cursor-pointer items-center justify-center rounded-3xl bg-black/25 p-2.5 ring-1 ring-white/25 backdrop-blur-xs transition active:scale-95"
            aria-label={dailyOfferCard.name}
          >
            <span className="absolute -top-2 start-2.5 z-20 rounded-full bg-[#facc15] px-2.5 py-0.5 text-[11px] font-black text-[#1c1306] shadow-md ring-1 ring-[#1a1026]/20">
              جديد
            </span>
            <div className="relative flex h-full w-full items-center justify-center">
              <img
                src={dailyOfferCard.image}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="h-[96px] w-[70px] -translate-x-2.5 translate-y-1 -rotate-[9deg] rounded-xl border-[2px] border-[#150821] object-cover shadow-lg shadow-black/45"
              />
              <img
                src={dailyOfferCard.image}
                alt={dailyOfferCard.name}
                draggable={false}
                className="absolute h-[96px] w-[70px] translate-x-2.5 -translate-y-0.5 rotate-[7deg] rounded-xl border-[2px] border-[#150821] object-cover shadow-xl shadow-black/55"
              />
            </div>
          </button>
        </div>
      </section>

      {/* Horizontal Filter Chips */}
      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto overscroll-x-contain px-4 py-1 [-webkit-overflow-scrolling:touch] [touch-action:pan-x_pan-y]">
        {CATEGORIES.map((cat) => {
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`h-10 shrink-0 cursor-pointer rounded-full px-5 text-sm font-extrabold whitespace-nowrap transition active:scale-95 ${
                active
                  ? "bg-slate-950 text-white shadow-sm dark:bg-white dark:text-[#120d26]"
                  : "border border-violet-200 bg-white/90 text-slate-700 hover:bg-violet-50 dark:border-[#342764] dark:bg-[#191233] dark:text-violet-100/85 dark:hover:bg-[#241a4a]"
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Media & Backgrounds Lifetime Subscription Card */}
      {category === "all" && (
        <section className="rounded-3xl border border-violet-300/60 bg-gradient-to-l from-violet-600/95 via-purple-600/95 to-fuchsia-600/95 p-4 text-white shadow-lg shadow-purple-950/30">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur-xs">
              <Film className="h-7 w-7 text-amber-200" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-base font-black">
                  حزمة الخلفيات والفيديو
                </h3>
                {(shopState.mediaUnlocked || isInfinite) && (
                  <span className="shrink-0 rounded-full bg-emerald-400/90 px-2 py-0.5 text-[10px] font-black text-emerald-950">
                    مفعّلة
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] font-semibold text-white/85">
                إضافة الخلفيات والصور المتحركة (GIF) والفيديو للأبد — تُدفع مرة واحدة فقط
              </p>
            </div>
          </div>

          <div className="mt-3.5 flex gap-2">
            <button
              type="button"
              onClick={() => {
                setGiftMode(false);
                setGiftError(null);
                setGiftBlockedReason(null);
                setGiftRecipient(null);
                setSelected({ kind: "media", item: MEDIA_PACKAGE_ITEM });
              }}
              className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-amber-300 text-xs font-black text-amber-950 transition hover:bg-amber-200 active:scale-[0.98]"
            >
              {shopState.mediaUnlocked || isInfinite ? (
                <>
                  <Check className="h-4 w-4 stroke-[3]" />
                  <span>مفعّلة لحسابك</span>
                </>
              ) : (
                <>
                  <Coins className="h-4 w-4" />
                  <span className="tabular-nums">تفعيل بـ {MEDIA_PACKAGE_ITEM.price}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setGiftMode(true);
                setGiftError(null);
                setGiftBlockedReason(null);
                setGiftRecipient(null);
                setSelected({ kind: "media", item: MEDIA_PACKAGE_ITEM });
              }}
              className="flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-white/20 px-4 text-xs font-black text-white ring-1 ring-white/30 transition hover:bg-white/30 active:scale-[0.98]"
            >
              <Gift className="h-4 w-4" />
              <span>إهداء لصديق</span>
            </button>
          </div>
        </section>
      )}

      {/* Frames Horizontal Carousel */}
      {showFrames && (
        <SmoothCarousel title="فريمات" count={SHOP_FRAMES.length}>
          {SHOP_FRAMES.map((frame) => {
            const owned = shopState.ownedFrames.includes(frame.id);
            const equipped = shopState.equippedFrameId === frame.id;

            return (
              <button
                key={frame.id}
                type="button"
                draggable={false}
                onClick={() => setSelected({ kind: "frame", item: frame })}
                className="group flex w-[164px] shrink-0 cursor-pointer select-none flex-col text-start transition active:scale-[0.97]"
              >
                <div
                  className={`relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-[26px] bg-gradient-to-b ${frame.bgClass} p-1 shadow-lg ring-1 ${
                    equipped
                      ? "ring-2 ring-amber-300 shadow-amber-500/20"
                      : "ring-white/15"
                  }`}
                >
                  {frame.isNew && !owned && (
                    <span className="absolute start-2.5 top-2.5 z-20 rounded-full bg-amber-300 px-2.5 py-0.5 text-[10px] font-black text-amber-950 shadow-sm">
                      جديد
                    </span>
                  )}

                  {owned && (
                    <span
                      className={`absolute end-2.5 top-2.5 z-20 flex h-6 w-6 items-center justify-center rounded-full shadow-sm ${
                        equipped
                          ? "bg-amber-300 text-amber-950"
                          : "bg-emerald-400 text-emerald-950"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </span>
                  )}

                  <PlayerAvatar
                    name={displayName}
                    photoUrl={user?.photo_url}
                    frameId={frame.id}
                    size="xl"
                    className="!h-[148px] !w-[148px] transition-transform duration-200 group-hover:scale-105"
                  />
                </div>

                <p className="mt-2 truncate px-1 text-sm font-extrabold text-slate-900 dark:text-white">
                  {frame.name}
                </p>

                <div className="mt-0.5 flex items-center gap-1 px-1 text-xs font-extrabold text-amber-500 dark:text-amber-300 tabular-nums">
                  {equipped ? (
                    <span className="text-emerald-500 dark:text-emerald-300">مُفعّل الآن</span>
                  ) : owned ? (
                    <span className="text-violet-500 dark:text-violet-300">مملوك</span>
                  ) : frame.price === 0 ? (
                    <span className="text-emerald-500 dark:text-emerald-300">مجاني</span>
                  ) : (
                    <>
                      <Coins className="h-3.5 w-3.5" />
                      <span>{frame.price}</span>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </SmoothCarousel>
      )}

      {/* Connect 4 Discs Horizontal Carousel */}
      {showDiscs && (
        <SmoothCarousel title="كونكت فور" count={SHOP_DISCS.length}>
          {SHOP_DISCS.map((disc) => {
            const owned = shopState.ownedDiscs.includes(disc.id);
            const equipped = shopState.equippedDiscId === disc.id;

            return (
              <button
                key={disc.id}
                type="button"
                draggable={false}
                onClick={() => setSelected({ kind: "disc", item: disc })}
                className="group flex w-[142px] shrink-0 cursor-pointer select-none flex-col text-start transition active:scale-[0.97]"
              >
                <div
                  className={`relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-[26px] bg-gradient-to-b ${disc.bgClass} p-3 shadow-lg ring-1 ${
                    equipped
                      ? "ring-2 ring-amber-300 shadow-amber-500/20"
                      : "ring-white/15"
                  }`}
                >
                  {disc.isNew && !owned && (
                    <span className="absolute start-2.5 top-2.5 z-20 rounded-full bg-amber-300 px-2.5 py-0.5 text-[10px] font-black text-amber-950 shadow-sm">
                      جديد
                    </span>
                  )}

                  {owned && (
                    <span
                      className={`absolute end-2.5 top-2.5 z-20 flex h-6 w-6 items-center justify-center rounded-full shadow-sm ${
                        equipped
                          ? "bg-amber-300 text-amber-950"
                          : "bg-emerald-400 text-emerald-950"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </span>
                  )}

                  <img
                    src={disc.image}
                    alt={disc.name}
                    draggable={false}
                    className="h-[106px] w-[106px] select-none rounded-full object-cover shadow-xl shadow-black/40 transition-transform duration-200 group-hover:scale-105"
                  />
                </div>

                <p className="mt-2 truncate px-1 text-sm font-extrabold text-slate-900 dark:text-white">
                  {disc.name}
                </p>

                <div className="mt-0.5 flex items-center gap-1 px-1 text-xs font-extrabold text-amber-500 dark:text-amber-300 tabular-nums">
                  {equipped ? (
                    <span className="text-emerald-500 dark:text-emerald-300">مُفعّل الآن</span>
                  ) : owned ? (
                    <span className="text-violet-500 dark:text-violet-300">مملوك</span>
                  ) : (
                    <>
                      <Coins className="h-3.5 w-3.5" />
                      <span>{disc.price}</span>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </SmoothCarousel>
      )}

      {/* Pool Cues Horizontal Carousel */}
      {showCues && (
        <SmoothCarousel title="بلياردو" count={SHOP_POOL_CUES.length}>
          {SHOP_POOL_CUES.map((cue) => {
            const owned = ownedCues.includes(cue.id);
            const equipped = shopState.equippedCueId === cue.id;

            return (
              <button
                key={cue.id}
                type="button"
                draggable={false}
                onClick={() => setSelected({ kind: "cue", item: cue })}
                className="group flex w-[176px] shrink-0 cursor-pointer select-none flex-col text-start transition active:scale-[0.97]"
              >
                <div
                  className={`relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-[24px] p-3 shadow-lg ring-1 ${
                    equipped
                      ? "ring-2 ring-amber-300 shadow-amber-500/20"
                      : "ring-white/15"
                  }`}
                  style={{
                    background: `radial-gradient(circle at 50% 40%, ${cue.accentColor}30, ${cue.baseColor} 78%, #0b0918 100%)`,
                  }}
                >
                  {owned && (
                    <span
                      className={`absolute end-2.5 top-2.5 z-20 flex h-6 w-6 items-center justify-center rounded-full shadow-sm ${
                        equipped
                          ? "bg-amber-300 text-amber-950"
                          : "bg-emerald-400 text-emerald-950"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </span>
                  )}

                  <CuePreview cue={cue} size="md" />
                </div>

                <p className="mt-2 truncate px-1 text-sm font-extrabold text-slate-900 dark:text-white">
                  {cue.nameAr}
                </p>

                <div className="mt-0.5 flex items-center gap-1 px-1 text-xs font-extrabold text-amber-500 dark:text-amber-300 tabular-nums">
                  {equipped ? (
                    <span className="text-emerald-500 dark:text-emerald-300">مُفعّلة الآن</span>
                  ) : owned ? (
                    <span className="text-violet-500 dark:text-violet-300">مملوكة</span>
                  ) : (
                    <>
                      <Coins className="h-3.5 w-3.5" />
                      <span>{cue.price}</span>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </SmoothCarousel>
      )}

      {/* Memory Match Card Backs Horizontal Carousel (VERY BOTTOM — matches IMG_8338 style, NO 'جديد' badge here) */}
      {showCards && (
        <SmoothCarousel title="البطاقات" count={SHOP_PAID_CARDS.length}>
          {SHOP_PAID_CARDS.map((card) => {
            const owned = ownedCards.includes(card.id);
            const equipped = shopState.equippedCardId === card.id;

            return (
              <button
                key={card.id}
                type="button"
                draggable={false}
                onClick={() => setSelected({ kind: "card", item: card })}
                className="group flex w-[148px] shrink-0 cursor-pointer select-none flex-col text-start transition active:scale-[0.97]"
              >
                {/* Signature blue thick rounded frame matching IMG_8338 */}
                <div
                  className={`relative aspect-square w-full rounded-[24px] bg-[#2b74d1] p-[8px] shadow-lg ${
                    equipped ? "ring-2 ring-amber-300 shadow-amber-500/25" : ""
                  }`}
                >
                  <div
                    className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-[17px] bg-gradient-to-b ${card.bgClass}`}
                  >
                    {owned && (
                      <span
                        className={`absolute end-2 top-2 z-20 flex h-6 w-6 items-center justify-center rounded-full shadow-sm ${
                          equipped
                            ? "bg-amber-300 text-amber-950"
                            : "bg-emerald-400 text-emerald-950"
                        }`}
                      >
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </span>
                    )}

                    {/* Pair of overlapping tilted card backs */}
                    <div className="relative flex h-full w-full items-center justify-center transition-transform duration-200 group-hover:scale-[1.04]">
                      <img
                        src={card.image}
                        alt=""
                        aria-hidden="true"
                        draggable={false}
                        className="h-[78px] w-[58px] -translate-x-3 translate-y-0.5 -rotate-[8deg] rounded-[9px] border-[1.75px] border-[#150821] object-cover shadow-lg shadow-black/45"
                      />
                      <img
                        src={card.image}
                        alt={card.name}
                        draggable={false}
                        className="absolute h-[78px] w-[58px] translate-x-3 -translate-y-0.5 rotate-[7deg] rounded-[9px] border-[1.75px] border-[#150821] object-cover shadow-xl shadow-black/55"
                      />
                    </div>
                  </div>
                </div>

                <p className="mt-2 truncate px-1 text-sm font-extrabold text-slate-900 dark:text-white">
                  {card.name}
                </p>

                <div className="mt-0.5 flex items-center gap-1 px-1 text-xs font-extrabold text-amber-500 dark:text-amber-300 tabular-nums">
                  {equipped ? (
                    <span className="text-emerald-500 dark:text-emerald-300">مُفعّلة لك</span>
                  ) : owned ? (
                    <span className="text-violet-500 dark:text-violet-300">مملوكة</span>
                  ) : (
                    <>
                      <Coins className="h-3.5 w-3.5" />
                      <span>{card.price}</span>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </SmoothCarousel>
      )}

      {/* Purchase / Equip Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={closeModal}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md rounded-t-3xl border border-violet-200 bg-white p-5 shadow-2xl dark:border-[#3a2c6f] dark:bg-[#191233] sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-extrabold text-violet-700 dark:bg-[#2a1f52] dark:text-violet-200">
                {giftMode
                  ? "إهداء صديق"
                  : selected.kind === "frame"
                    ? "إطار أفاتار"
                    : selected.kind === "disc"
                      ? "قرص كونكت فور"
                      : selected.kind === "card"
                        ? "بطاقة تطابق (تظهر لك فقط)"
                        : selected.kind === "media"
                          ? "اشتراك مدى الحياة"
                          : "عصا بلياردو"}
              </span>
              <button
                type="button"
                onClick={closeModal}
                aria-label={t.close}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-violet-100 text-violet-700 hover:bg-violet-200 dark:bg-[#2a1f52] dark:text-violet-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div
              className={`mt-4 flex flex-col items-center justify-center rounded-3xl p-5 ring-1 ring-white/15 ${
                selected.kind === "cue"
                  ? ""
                  : selected.kind === "media"
                    ? "bg-gradient-to-br from-violet-600 via-purple-700 to-fuchsia-600"
                    : `bg-gradient-to-b ${selected.item.bgClass}`
              }`}
              style={
                selected.kind === "cue"
                  ? {
                      background: `radial-gradient(circle at 50% 40%, ${selected.item.accentColor}38, ${selected.item.baseColor} 78%, #0b0918 100%)`,
                    }
                  : undefined
              }
            >
              {selected.kind === "frame" ? (
                <PlayerAvatar
                  name={displayName}
                  photoUrl={user?.photo_url}
                  frameId={selected.item.id}
                  size="xl"
                  targetAvatarPx={104}
                  minFramePx={172}
                  maxFramePx={216}
                />
              ) : selected.kind === "disc" ? (
                <img
                  src={selected.item.image}
                  alt={selected.item.name}
                  className="h-32 w-32 rounded-full object-cover shadow-2xl shadow-black/50"
                />
              ) : selected.kind === "card" ? (
                <div className="relative flex h-44 w-44 items-center justify-center rounded-[26px] bg-[#2b74d1] p-2.5 shadow-xl">
                  <div
                    className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-[18px] bg-gradient-to-b ${selected.item.bgClass}`}
                  >
                    <img
                      src={selected.item.image}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      className="h-[108px] w-[78px] -translate-x-4 translate-y-1 -rotate-[9deg] rounded-xl border-[2px] border-[#150821] object-cover shadow-xl shadow-black/50"
                    />
                    <img
                      src={selected.item.image}
                      alt={selected.item.name}
                      draggable={false}
                      className="absolute h-[108px] w-[78px] translate-x-4 -translate-y-0.5 rotate-[7deg] rounded-xl border-[2px] border-[#150821] object-cover shadow-2xl shadow-black/60"
                    />
                  </div>
                </div>
              ) : selected.kind === "media" ? (
                <div className="flex h-28 w-28 items-center justify-center rounded-3xl bg-white/15 ring-1 ring-white/30">
                  <Film className="h-14 w-14 text-amber-200" />
                </div>
              ) : (
                <div className="flex h-28 w-full items-center justify-center">
                  <CuePreview cue={selected.item} size="lg" />
                </div>
              )}
              <h3 className="mt-4 text-xl font-black text-white">
                {selected.kind === "cue" ? selected.item.nameAr : selected.item.name}
              </h3>
              {selected.kind === "card" && (
                <p className="mt-1 text-center text-xs font-semibold text-white/85">
                  تظهر لك فقط على جهازك في لعبة تطابق البطاقات ولا يراها الخصوم
                </p>
              )}
              {selected.kind === "media" && (
                <p className="mt-1.5 text-center text-xs font-semibold text-white/85">
                  يدعم الخلفيات والصور المتحركة (GIF) والفيديو حتى 20 ثانية — دفع لمرة واحدة فقط
                </p>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between rounded-2xl bg-violet-50 px-4 py-3 text-sm font-bold dark:bg-[#120d26]">
              <span className="text-slate-600 dark:text-violet-200/75">رصيدك الحالي</span>
              <span className="flex items-center gap-1.5 font-extrabold text-amber-500 dark:text-amber-300 tabular-nums">
                <Coins className="h-4 w-4" />
                {isInfinite ? "♾️" : shopState.coins}
              </span>
            </div>

            {(() => {
              const owned =
                selected.kind === "frame"
                  ? shopState.ownedFrames.includes(selected.item.id)
                  : selected.kind === "disc"
                    ? shopState.ownedDiscs.includes(selected.item.id)
                    : selected.kind === "card"
                      ? ownedCards.includes(selected.item.id)
                      : selected.kind === "media"
                        ? Boolean(shopState.mediaUnlocked || isInfinite)
                        : ownedCues.includes(selected.item.id);
              const equipped =
                selected.kind === "frame"
                  ? shopState.equippedFrameId === selected.item.id
                  : selected.kind === "disc"
                    ? shopState.equippedDiscId === selected.item.id
                    : selected.kind === "card"
                      ? shopState.equippedCardId === selected.item.id
                      : selected.kind === "media"
                        ? Boolean(shopState.mediaUnlocked || isInfinite)
                        : shopState.equippedCueId === selected.item.id;
              const canAfford = isInfinite || shopState.coins >= selected.item.price;

              if (giftMode) {
                return (
                  <div className="mt-4 space-y-3">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={giftQuery}
                        onChange={(e) => {
                          setGiftQuery(e.target.value);
                          setGiftRecipient(null);
                          setGiftError(null);
                          setGiftBlockedReason(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void handleGiftLookup();
                        }}
                        placeholder="آيدي الحساب أو @username"
                        className="h-11 flex-1 rounded-2xl border border-violet-200 bg-violet-50 px-3.5 text-sm font-bold text-slate-900 outline-none focus:border-violet-500 dark:border-[#3c2d73] dark:bg-[#120d26] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => void handleGiftLookup()}
                        disabled={giftLookingUp}
                        className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-2xl bg-violet-600 px-4 text-sm font-extrabold text-white transition hover:bg-violet-500 active:scale-95 disabled:opacity-50"
                      >
                        {giftLookingUp ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Search className="h-4 w-4" />
                        )}
                        <span>بحث</span>
                      </button>
                    </div>

                    {giftError && (
                      <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-300">
                        {giftError}
                      </p>
                    )}

                    {giftRecipient && (
                      <div
                        className={`flex items-center gap-3 rounded-2xl border p-3 ${
                          giftBlockedReason
                            ? "border-rose-400/50 bg-rose-500/10"
                            : "border-emerald-400/40 bg-emerald-500/10"
                        }`}
                      >
                        <PlayerAvatar
                          name={giftRecipient.name}
                          photoUrl={giftRecipient.photoUrl}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-black text-slate-900 dark:text-white">
                            {giftRecipient.name}
                          </p>
                          <p
                            className={`truncate text-xs font-bold ${
                              giftBlockedReason
                                ? "text-rose-600 dark:text-rose-300"
                                : "text-emerald-700 dark:text-emerald-300"
                            }`}
                            dir="ltr"
                          >
                            {giftRecipient.username ? `@${giftRecipient.username} · ` : ""}ID: {giftRecipient.userId}
                          </p>
                        </div>
                      </div>
                    )}

                    {giftBlockedReason && (
                      <p className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2.5 text-center text-xs font-black text-rose-600 dark:text-rose-300">
                        ⚠️ {giftBlockedReason}
                      </p>
                    )}

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setGiftMode(false);
                          setGiftError(null);
                          setGiftBlockedReason(null);
                        }}
                        className="flex h-12 cursor-pointer items-center justify-center rounded-2xl border border-violet-200 bg-violet-50 px-4 text-sm font-extrabold text-slate-700 transition hover:bg-violet-100 dark:border-[#3c2d73] dark:bg-[#231947] dark:text-violet-100"
                      >
                        رجوع
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleConfirmGift()}
                        disabled={!giftRecipient || !canAfford || giftSending || Boolean(giftBlockedReason)}
                        className="flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-fuchsia-500 to-violet-600 text-sm font-black text-white shadow-md transition hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {giftSending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Gift className="h-4 w-4" />
                        )}
                        <span>
                          {giftBlockedReason
                            ? "يمتلك هذا الغرض بالفعل"
                            : !canAfford
                              ? "الرصيد غير كافٍ"
                              : isInfinite
                                ? "تأكيد الإهداء"
                                : `تأكيد الإهداء (${selected.item.price})`}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleConfirmPurchase()}
                    disabled={
                      selected.kind === "media"
                        ? owned || !canAfford || mediaUnlocking
                        : !owned && !canAfford
                    }
                    className={`flex h-13 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl text-base font-black transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
                      equipped
                        ? "bg-slate-200 text-slate-800 dark:bg-[#2a1f52] dark:text-violet-100"
                        : owned
                          ? "bg-emerald-500 text-white hover:bg-emerald-400"
                          : "bg-gradient-to-l from-amber-300 via-amber-400 to-yellow-300 text-amber-950 hover:brightness-105"
                    }`}
                  >
                    {mediaUnlocking && selected.kind === "media" ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : selected.kind === "media" && owned ? (
                      "مفعّلة لحسابك مدى الحياة"
                    ) : equipped ? (
                      "إزالة التفعيل"
                    ) : owned ? (
                      "تفعيل الآن"
                    ) : selected.item.price === 0 ? (
                      "تجربة وتفعيل مجاناً"
                    ) : (
                      <>
                        <Coins className="h-5 w-5" />
                        <span className="tabular-nums">
                          {canAfford ? `شراء بـ ${selected.item.price}` : "الرصيد غير كافٍ"}
                        </span>
                      </>
                    )}
                  </button>

                  {selected.item.price > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setGiftMode(true);
                        setGiftError(null);
                        setGiftBlockedReason(null);
                        setGiftRecipient(null);
                      }}
                      disabled={!canAfford}
                      className="flex h-13 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-l from-fuchsia-500 to-violet-600 px-4 text-sm font-black text-white shadow-md transition hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Gift className="h-4.5 w-4.5" />
                      <span>إهداء</span>
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

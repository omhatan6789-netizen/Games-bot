import { useEffect } from "react";
import { Check, Package, X } from "lucide-react";
import { POOL_CUES, POOL_THEMES } from "../games/pool/game/poolCues";
import { CuePreview } from "./CuePreview";
import { PlayerAvatar } from "./PlayerAvatar";
import {
  DEFAULT_CARD_ID,
  SHOP_CARDS,
  SHOP_DISCS,
  SHOP_FRAMES,
  type ShopState,
} from "./shopCatalog";
import type { TelegramUserInfo } from "./types";

export interface PoolProfileState {
  cueId: string;
  themeId: string;
}

interface MyItemsModalProps {
  open: boolean;
  user: TelegramUserInfo | null;
  playerName: string;
  shopState: ShopState;
  poolProfile: PoolProfileState;
  onEquipFrame: (frameId: string | null) => void;
  onEquipDisc: (discId: string | null) => void;
  onEquipCard: (cardId: string) => void;
  onChangePoolItems: (next: Partial<PoolProfileState>) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function MyItemsModal({
  open,
  user,
  playerName,
  shopState,
  poolProfile,
  onEquipFrame,
  onEquipDisc,
  onEquipCard,
  onChangePoolItems,
  onClose,
  onToast,
}: MyItemsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const ownedFrameItems = SHOP_FRAMES.filter((f) => shopState.ownedFrames.includes(f.id));
  const ownedDiscItems = SHOP_DISCS.filter((d) => shopState.ownedDiscs.includes(d.id));
  const ownedCardIds = Array.isArray(shopState.ownedCards)
    ? shopState.ownedCards
    : [DEFAULT_CARD_ID];
  const ownedCardItems = SHOP_CARDS.filter(
    (c) => c.isDefault || ownedCardIds.includes(c.id)
  );
  const ownedCueIds = Array.isArray(shopState.ownedCues) ? shopState.ownedCues : ["basic"];
  const ownedCueItems = POOL_CUES.filter(
    (c) => c.id !== "basic" && ownedCueIds.includes(c.id)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-violet-200 bg-white shadow-2xl dark:border-[#3a2c6f] dark:bg-[#191233] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-violet-200 dark:bg-violet-800 sm:hidden" />

        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-violet-200/70 px-5 py-4 dark:border-[#2e2258]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-violet-100 text-violet-700 dark:bg-[#2a1f52] dark:text-violet-200">
              <Package className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white leading-tight">
                مقتنياتي
              </h2>
              <p className="text-xs text-slate-500 dark:text-violet-200/65">
                بدّل بين الأساسي وكل العناصر التي تملكها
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

        {/* Scrollable sections grouped by game */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-4">
          {/* 1. Profile Frames */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                إطارات الأفاتار
              </h3>
              <span className="text-[11px] font-bold text-violet-500 dark:text-violet-300 tabular-nums">
                {ownedFrameItems.length + 1}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {/* Default Frame */}
              <button
                type="button"
                onClick={() => {
                  onEquipFrame(null);
                  onToast("تم اختيار الإطار الأساسي");
                }}
                className={`relative flex cursor-pointer flex-col items-center overflow-hidden rounded-2xl border p-2 transition active:scale-[0.97] ${
                  shopState.equippedFrameId === null
                    ? "border-violet-500 bg-violet-500/10 ring-1 ring-violet-400"
                    : "border-violet-200/80 bg-violet-50/50 hover:border-violet-300 dark:border-[#30245c] dark:bg-[#120d26]"
                }`}
              >
                {shopState.equippedFrameId === null && (
                  <span className="absolute end-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-violet-500 text-white">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                )}
                <PlayerAvatar
                  name={playerName}
                  photoUrl={user?.photo_url}
                  frameId={null}
                  size="lg"
                />
                <span className="mt-2 text-xs font-extrabold text-slate-800 dark:text-white">
                  الأساسي
                </span>
              </button>

              {ownedFrameItems.map((frame) => {
                const active = shopState.equippedFrameId === frame.id;
                return (
                  <button
                    key={frame.id}
                    type="button"
                    onClick={() => {
                      onEquipFrame(frame.id);
                      onToast(`تم تفعيل إطار «${frame.name}»`);
                    }}
                    className={`relative flex cursor-pointer flex-col items-center overflow-hidden rounded-2xl border p-1.5 transition active:scale-[0.97] ${
                      active
                        ? "border-amber-400 bg-amber-400/10 ring-1 ring-amber-300"
                        : "border-violet-200/80 bg-violet-50/50 hover:border-violet-300 dark:border-[#30245c] dark:bg-[#120d26]"
                    }`}
                  >
                    {active && (
                      <span className="absolute end-1.5 top-1.5 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-amber-950">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}
                    <PlayerAvatar
                      name={playerName}
                      photoUrl={user?.photo_url}
                      frameId={frame.id}
                      size="md"
                      targetAvatarPx={46}
                      minFramePx={72}
                      maxFramePx={84}
                    />
                    <span className="mt-1 w-full truncate text-center text-[11px] font-extrabold text-slate-800 dark:text-white">
                      {frame.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 1.5 Memory Match Card Backs */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                تطابق البطاقات (شكل البطاقة لك فقط)
              </h3>
              <span className="text-[11px] font-bold text-violet-500 dark:text-violet-300 tabular-nums">
                {ownedCardItems.length}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {ownedCardItems.map((card) => {
                const active = (shopState.equippedCardId || DEFAULT_CARD_ID) === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      onEquipCard(card.id);
                      onToast(
                        card.isDefault
                          ? "تم اختيار بطاقة القط الذهبي الأساسية"
                          : `تم تفعيل بطاقة «${card.name}»`
                      );
                    }}
                    className={`relative flex cursor-pointer flex-col items-center rounded-2xl border p-2 transition active:scale-[0.97] ${
                      active
                        ? card.isDefault
                          ? "border-violet-500 bg-violet-500/10 ring-1 ring-violet-400"
                          : "border-amber-400 bg-amber-400/10 ring-1 ring-amber-300"
                        : "border-violet-200/80 bg-violet-50/50 hover:border-violet-300 dark:border-[#30245c] dark:bg-[#120d26]"
                    }`}
                  >
                    {active && (
                      <span
                        className={`absolute end-1.5 top-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full ${
                          card.isDefault
                            ? "bg-violet-500 text-white"
                            : "bg-amber-400 text-amber-950"
                        }`}
                      >
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}
                    <img
                      src={card.image}
                      alt={card.name}
                      className="h-20 w-14 rounded-lg object-cover shadow-md"
                    />
                    <span className="mt-1.5 w-full truncate text-center text-[11px] font-extrabold text-slate-800 dark:text-white">
                      {card.isDefault ? "الأساسي" : card.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Connect 4 Discs */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                كونكت فور (الأقراص)
              </h3>
              <span className="text-[11px] font-bold text-violet-500 dark:text-violet-300 tabular-nums">
                {ownedDiscItems.length + 1}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {/* Default Wooden Red Disc */}
              <button
                type="button"
                onClick={() => {
                  onEquipDisc(null);
                  onToast("تم اختيار قرص كونكت فور الأساسي");
                }}
                className={`relative flex cursor-pointer flex-col items-center rounded-2xl border p-2.5 transition active:scale-[0.97] ${
                  shopState.equippedDiscId === null
                    ? "border-violet-500 bg-violet-500/10 ring-1 ring-violet-400"
                    : "border-violet-200/80 bg-violet-50/50 hover:border-violet-300 dark:border-[#30245c] dark:bg-[#120d26]"
                }`}
              >
                {shopState.equippedDiscId === null && (
                  <span className="absolute end-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-violet-500 text-white">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                )}
                <div
                  className="h-12 w-12 rounded-full shadow-md"
                  style={{
                    background:
                      "radial-gradient(circle at 34% 28%, #e45242 0%, #c03227 54%, #821b14 100%)",
                  }}
                />
                <span className="mt-2 text-xs font-extrabold text-slate-800 dark:text-white">
                  الأساسي
                </span>
              </button>

              {ownedDiscItems.map((disc) => {
                const active = shopState.equippedDiscId === disc.id;
                return (
                  <button
                    key={disc.id}
                    type="button"
                    onClick={() => {
                      onEquipDisc(disc.id);
                      onToast(`تم تفعيل قرص «${disc.name}»`);
                    }}
                    className={`relative flex cursor-pointer flex-col items-center rounded-2xl border p-2.5 transition active:scale-[0.97] ${
                      active
                        ? "border-amber-400 bg-amber-400/10 ring-1 ring-amber-300"
                        : "border-violet-200/80 bg-violet-50/50 hover:border-violet-300 dark:border-[#30245c] dark:bg-[#120d26]"
                    }`}
                  >
                    {active && (
                      <span className="absolute end-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-amber-950">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}
                    <img
                      src={disc.image}
                      alt={disc.name}
                      className="h-12 w-12 rounded-full object-cover shadow-md"
                    />
                    <span className="mt-2 w-full truncate text-center text-xs font-extrabold text-slate-800 dark:text-white">
                      {disc.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Pool Cues */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                البلياردو (العصي)
              </h3>
              <span className="text-[11px] font-bold text-violet-500 dark:text-violet-300 tabular-nums">
                {ownedCueItems.length + 1}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {/* Default Basic Cue */}
              {(() => {
                const basicCue = POOL_CUES.find((c) => c.id === "basic") || POOL_CUES[0];
                return (
                  <button
                    type="button"
                    onClick={() => {
                      onChangePoolItems({ cueId: "basic" });
                      onToast("تم اختيار عصا البلياردو الأساسية");
                    }}
                    className={`relative flex cursor-pointer flex-col items-start rounded-2xl border p-2.5 text-start transition active:scale-[0.98] ${
                      poolProfile.cueId === "basic"
                        ? "border-violet-500 bg-violet-500/10 ring-1 ring-violet-400"
                        : "border-violet-200/80 bg-violet-50/50 hover:border-violet-300 dark:border-[#30245c] dark:bg-[#120d26]"
                    }`}
                  >
                    {poolProfile.cueId === "basic" && (
                      <span className="absolute end-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-violet-500 text-white">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}
                    <div
                      className="mb-2 flex h-12 w-full items-center justify-center overflow-hidden rounded-xl px-2"
                      style={{
                        background:
                          "radial-gradient(circle at 50% 40%, #34d39928, #1e1639 78%, #0b0918 100%)",
                      }}
                    >
                      <CuePreview cue={basicCue} size="sm" />
                    </div>
                    <span className="text-xs font-extrabold text-slate-800 dark:text-white">
                      الأساسي (كلاسيكية)
                    </span>
                  </button>
                );
              })()}

              {ownedCueItems.map((cue) => {
                const active = poolProfile.cueId === cue.id;
                return (
                  <button
                    key={cue.id}
                    type="button"
                    onClick={() => {
                      onChangePoolItems({ cueId: cue.id });
                      onToast(`تم تفعيل «${cue.nameAr}»`);
                    }}
                    className={`relative flex cursor-pointer flex-col items-start rounded-2xl border p-2.5 text-start transition active:scale-[0.98] ${
                      active
                        ? "border-amber-400 bg-amber-400/10 ring-1 ring-amber-300"
                        : "border-violet-200/80 bg-violet-50/50 hover:border-violet-300 dark:border-[#30245c] dark:bg-[#120d26]"
                    }`}
                  >
                    {active && (
                      <span className="absolute end-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-amber-950">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}
                    <div
                      className="mb-2 flex h-12 w-full items-center justify-center overflow-hidden rounded-xl px-2"
                      style={{
                        background: `radial-gradient(circle at 50% 40%, ${cue.accentColor}30, ${cue.baseColor} 78%, #0b0918 100%)`,
                      }}
                    >
                      <CuePreview cue={cue} size="sm" />
                    </div>
                    <span className="w-full truncate text-xs font-extrabold text-slate-800 dark:text-white">
                      {cue.nameAr}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Pool Table Themes */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              البلياردو (الطاولة)
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {POOL_THEMES.map((theme, idx) => {
                const active = poolProfile.themeId === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => {
                      onChangePoolItems({ themeId: theme.id });
                      onToast(`تم اختيار طاولة «${theme.nameAr}»`);
                    }}
                    className={`relative flex cursor-pointer items-center gap-2.5 rounded-2xl border p-2.5 text-start transition active:scale-[0.98] ${
                      active
                        ? "border-violet-500 bg-violet-500/10 ring-1 ring-violet-400"
                        : "border-violet-200/80 bg-violet-50/50 hover:border-violet-300 dark:border-[#30245c] dark:bg-[#120d26]"
                    }`}
                  >
                    <span
                      className="h-9 w-9 shrink-0 rounded-xl ring-2"
                      style={{
                        background: `radial-gradient(circle, ${theme.feltLight}, ${theme.feltDark})`,
                        boxShadow: `inset 0 0 0 2px ${theme.railLight}`,
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-extrabold text-slate-800 dark:text-white">
                        {idx === 0 ? `الأساسي` : theme.nameAr}
                      </span>
                      {idx === 0 && (
                        <span className="block truncate text-[10px] text-slate-500 dark:text-violet-200/65">
                          {theme.nameAr}
                        </span>
                      )}
                    </div>
                    {active && (
                      <Check className="h-4 w-4 shrink-0 text-violet-500 dark:text-amber-300" />
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <div className="shrink-0 border-t border-violet-200/70 p-4 dark:border-[#2e2258]">
          <button
            type="button"
            onClick={onClose}
            className="h-11 w-full cursor-pointer rounded-2xl bg-violet-500 text-sm font-black text-white transition hover:bg-violet-400 active:scale-[0.98]"
          >
            تم
          </button>
        </div>
      </div>
    </div>
  );
}

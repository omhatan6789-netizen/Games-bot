interface SurrenderConfirmModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Shared warm parchment-oak confirmation modal matching the reference video:
 * "هل تغادر المباراة؟" with twin buttons: dark walnut "استسلام" (left) and golden oak "أكمل اللعب" (right).
 */
export function SurrenderConfirmModal({
  open,
  onCancel,
  onConfirm,
}: SurrenderConfirmModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 px-5 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-[330px] rounded-[22px] px-5 py-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.55)]"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        style={{
          background:
            "repeating-linear-gradient(90deg, rgba(160,118,68,0.06) 0px, rgba(160,118,68,0.06) 2px, transparent 2px, transparent 9px), linear-gradient(160deg, #ead8b8 0%, #dfc49a 55%, #d3b282 100%)",
          border: "2px solid rgba(112, 74, 34, 0.55)",
          boxShadow:
            "0 24px 60px rgba(0,0,0,0.55), inset 0 2px 0 rgba(255,248,232,0.7), inset 0 -2px 0 rgba(120,76,34,0.35)",
        }}
      >
        <h3 className="text-[19px] font-black text-[#2a190c]">
          هل تستسلم من المباراة؟
        </h3>
        <p className="mt-1.5 text-[12px] font-bold leading-relaxed text-[#5c3d22]">
          تنتهي المباراة الآن، وسيُحتسب الفوز لخصمك
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2.5" dir="ltr">
          <button
            type="button"
            onClick={onConfirm}
            className="h-[46px] cursor-pointer rounded-[13px] text-[14px] font-black text-[#f6ead7] transition active:scale-95"
            style={{
              background: "linear-gradient(180deg, #543722 0%, #3a2414 100%)",
              border: "1.5px solid rgba(118,80,44,0.65)",
              boxShadow:
                "0 4px 10px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,228,192,0.18)",
            }}
          >
            استسلام
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="h-[46px] cursor-pointer rounded-[13px] text-[14px] font-black text-[#2b1a0c] transition active:scale-95"
            style={{
              background: "linear-gradient(180deg, #f3ddb0 0%, #deb978 100%)",
              border: "1.5px solid rgba(154,108,48,0.55)",
              boxShadow:
                "0 4px 10px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,250,235,0.75)",
            }}
          >
            أكمل اللعب
          </button>
        </div>
      </div>
    </div>
  );
}

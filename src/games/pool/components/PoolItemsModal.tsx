import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  POOL_CUES,
  POOL_THEMES,
  type PoolCueSpec,
  drawCueStickCanvas,
} from '../game/poolCues';
import { POOL_CUE_SPRITE_URLS } from '../game/poolCueSprites';

interface PoolItemsModalProps {
  open: boolean;
  currentCueId: string;
  currentThemeId: string;
  ownedCueIds: string[];
  onClose: () => void;
  onConfirm: (next: { cueId: string; themeId: string }) => void;
}

function CuePreviewCanvas({ cue }: { cue: PoolCueSpec }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 230;
    const h = 24;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(10, h / 2);
    drawCueStickCanvas(ctx, cue, 0, w - 20);
    ctx.restore();
  }, [cue]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: 230, height: 24 }}
      className="block max-w-full"
    />
  );
}

export function PoolItemsModal({
  open,
  currentCueId,
  currentThemeId,
  ownedCueIds,
  onClose,
  onConfirm,
}: PoolItemsModalProps) {
  const [tab, setTab] = useState<'cues' | 'themes'>('cues');
  const [draftCueId, setDraftCueId] = useState(currentCueId);
  const [draftThemeId, setDraftThemeId] = useState(currentThemeId);

  useEffect(() => {
    if (open) {
      setDraftCueId(currentCueId || 'basic');
      setDraftThemeId(currentThemeId || 'classic_blue');
      setTab('cues');
    }
  }, [open, currentCueId, currentThemeId]);

  if (!open) return null;

  const ownedSet = new Set(['basic', ...ownedCueIds]);
  const ownedCues = POOL_CUES.filter((c) => ownedSet.has(c.id));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-2 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-banner-pop relative flex max-h-[84dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#121621] text-white shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
          <h3 className="m-0 text-base font-black text-white">عناصري</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-white/8 text-white/80 hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 border-b border-white/10 bg-[#0d111a] px-2 pt-1 text-xs font-extrabold">
          <button
            type="button"
            onClick={() => setTab('cues')}
            className={`cursor-pointer border-b-2 py-2.5 transition ${
              tab === 'cues'
                ? 'border-sky-400 text-sky-400'
                : 'border-transparent text-white/55 hover:text-white/85'
            }`}
          >
            عصيّي ({ownedCues.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('themes')}
            className={`cursor-pointer border-b-2 py-2.5 transition ${
              tab === 'themes'
                ? 'border-sky-400 text-sky-400'
                : 'border-transparent text-white/55 hover:text-white/85'
            }`}
          >
            الثيمات
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
          {tab === 'cues' && (
            <>
              {ownedCues.map((cue) => {
                const selected = draftCueId === cue.id;
                const customSpriteUrl = POOL_CUE_SPRITE_URLS[cue.id];
                const isBasic = cue.id === 'basic';
                return (
                  <button
                    key={cue.id}
                    type="button"
                    onClick={() => setDraftCueId(cue.id)}
                    className={`flex w-full cursor-pointer flex-col gap-2 rounded-2xl border p-3 text-right transition ${
                      selected
                        ? 'border-sky-400 bg-sky-500/12 shadow-[0_0_0_1px_rgba(56,189,248,0.45)]'
                        : 'border-white/10 bg-[#1a2030] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-black text-white">
                        {cue.nameAr}
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                          selected
                            ? 'bg-sky-500 text-white'
                            : isBasic
                              ? 'bg-white/10 text-white/75'
                              : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" />}
                        {selected ? 'مُجهزة' : isBasic ? 'أساسية' : 'مملوكة'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0e131e] px-3 py-2">
                      <div className="flex min-w-0 flex-1 items-center">
                        {customSpriteUrl ? (
                          <img
                            src={customSpriteUrl}
                            alt={cue.nameAr}
                            referrerPolicy="no-referrer"
                            className="h-11 w-full max-w-[245px] object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)] sm:h-12"
                          />
                        ) : (
                          <CuePreviewCanvas cue={cue} />
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}

              {ownedCues.length <= 1 && (
                <div className="rounded-2xl border border-dashed border-white/15 bg-white/5 px-4 py-3 text-center text-xs font-bold text-white/65">
                  باقي العصي متوفرة للشراء في المتجر الرئيسي
                </div>
              )}
            </>
          )}

          {tab === 'themes' && (
            <div className="space-y-2.5">
              {POOL_THEMES.map((theme) => {
                const selected = draftThemeId === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setDraftThemeId(theme.id)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-2xl border p-3 text-right transition ${
                      selected
                        ? 'border-sky-400 bg-sky-500/12'
                        : 'border-white/10 bg-[#1a2030] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="h-11 w-20 rounded-xl border-4 shadow-inner"
                        style={{
                          background: `radial-gradient(circle, ${theme.feltLight}, ${theme.feltDark})`,
                          borderColor: theme.railLight,
                        }}
                      />
                      <span className="text-xs font-black text-white">
                        {theme.nameAr}
                      </span>
                    </div>
                    <span
                      className={`rounded-xl px-3 py-1 text-xs font-black ${
                        selected ? 'bg-sky-500 text-white' : 'bg-white/10 text-white/75'
                      }`}
                    >
                      {selected ? 'مُفعل' : 'اختيار'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-white/10 bg-[#0d111a] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl bg-white/10 px-4 py-2.5 text-xs font-black text-white/80"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm({
                cueId: draftCueId,
                themeId: draftThemeId,
              });
              onClose();
            }}
            className="cursor-pointer rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-6 py-2.5 text-sm font-black text-white shadow-lg active:translate-y-0.5"
          >
            تأكيد
          </button>
        </div>
      </div>
    </div>
  );
}

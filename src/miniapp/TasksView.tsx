import { useCallback, useEffect, useState } from "react";
import {
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Coins,
  ExternalLink,
  Gamepad2,
  Loader2,
  Users,
} from "lucide-react";
import type { TranslationDict } from "./i18n";
import type { TaskItem, WalletState } from "./types";

interface TasksViewProps {
  t: TranslationDict;
  onWalletUpdated?: (wallet: WalletState) => void;
  onToast?: (msg: string) => void;
}

function formatCountdown(expiresAt: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000));
  if (diffSec <= 0) return "انتهت";
  const d = Math.floor(diffSec / 86400);
  const h = Math.floor((diffSec % 86400) / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  if (d > 0) return `${d}ي ${h}س`;
  if (h > 0) return `${h}س ${m}د`;
  if (m > 0) return `${m}د ${String(s).padStart(2, "0")}ث`;
  return `${s}ث`;
}

export function TasksView({ t, onWalletUpdated, onToast }: TasksViewProps) {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const initData = window.Telegram?.WebApp?.initData || "";
      const res = await fetch("/api/miniapp/tasks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ initData }),
      });
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean; tasks?: TaskItem[] };
        setTasks(data?.ok && Array.isArray(data.tasks) ? data.tasks : []);
      } else {
        setTasks([]);
      }
    } catch {
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const visibleTasks = tasks.filter(
    (item) => new Date(item.expiresAt).getTime() > nowMs
  );

  const handleOpenLink = (url: string) => {
    const tg = window.Telegram?.WebApp;
    if (tg?.openTelegramLink && /^https:\/\/t\.me\//i.test(url)) {
      tg.openTelegramLink(url);
      return;
    }
    window.location.href = url;
  };

  const handleClaim = async (task: TaskItem) => {
    const initData = window.Telegram?.WebApp?.initData || "";
    if (!initData) {
      onToast?.("يرجى فتح التطبيق من داخل تيليجرام لاستلام الجوائز.");
      return;
    }
    setClaimingId(task.id);
    try {
      const res = await fetch("/api/miniapp/tasks/claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ initData, taskId: task.id }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        earned?: number;
        wallet?: WalletState;
      } | null;
      if (!res.ok || !data?.ok) {
        onToast?.(data?.error || "تعذّر التحقق من المهمة.");
        return;
      }
      if (data.wallet) onWalletUpdated?.(data.wallet);
      setTasks((prev) =>
        prev.map((item) =>
          item.id === task.id ? { ...item, claimed: true } : item
        )
      );
      onToast?.(`مبروك! حصلت على ${data.earned ?? task.rewardCoins} عملة`);
    } catch {
      onToast?.("تعذّر الاتصال بالسيرفر حالياً.");
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <div className="space-y-4 pb-28">
      <header className="flex items-center justify-between pt-3">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
          {t.tasksTitle}
        </h1>
        {visibleTasks.length > 0 && (
          <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-extrabold text-violet-700 tabular-nums dark:bg-[#241a4a] dark:text-violet-200">
            {visibleTasks.length} مهمة
          </span>
        )}
      </header>

      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-violet-200/80 bg-white/95 py-16 text-violet-500 dark:border-[#30245c] dark:bg-[#191233]/95">
          <Loader2 className="h-7 w-7 animate-spin" />
          <span className="mt-2 text-xs font-bold">جاري تحميل المهام...</span>
        </div>
      ) : visibleTasks.length === 0 ? (
        <section className="flex flex-col items-center justify-center rounded-3xl border border-violet-200/80 bg-white/95 px-6 py-16 text-center dark:border-[#30245c] dark:bg-[#191233]/95">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-violet-100 text-violet-600 dark:bg-[#2a1f52] dark:text-violet-300">
            <ClipboardCheck className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-base font-extrabold text-slate-900 dark:text-white">
            {t.tasksEmptyTitle}
          </h2>
          <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-violet-200/65">
            {t.tasksEmptyDesc}
          </p>
        </section>
      ) : (
        <div className="space-y-3">
          {visibleTasks.map((task) => {
            const isGame = task.kind === "game";
            const isBot = task.kind === "bot";
            const pct = Math.min(100, Math.round((task.progress / Math.max(1, task.goalCount)) * 100));
            const gameReady = !isGame || task.progress >= task.goalCount;
            const busy = claimingId === task.id;

            return (
              <section
                key={task.id}
                className="rounded-3xl border border-violet-200/80 bg-white/95 p-4 shadow-sm dark:border-[#30245c] dark:bg-[#191233]/95"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                      task.claimed
                        ? "bg-emerald-500/15 text-emerald-500"
                        : isGame
                          ? "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300"
                          : isBot
                            ? "bg-sky-500/15 text-sky-600 dark:text-sky-300"
                            : "bg-violet-500/15 text-violet-600 dark:text-violet-300"
                    }`}
                  >
                    {task.claimed ? (
                      <CheckCircle2 className="h-6 w-6" />
                    ) : isGame ? (
                      <Gamepad2 className="h-6 w-6" />
                    ) : isBot ? (
                      <Bot className="h-6 w-6" />
                    ) : (
                      <Users className="h-6 w-6" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-sm font-black text-slate-900 dark:text-white">
                        {task.title}
                      </h3>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-xs font-black text-amber-600 tabular-nums dark:text-amber-300">
                        <Coins className="h-3.5 w-3.5" />
                        +{task.rewardCoins}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-violet-200/65 tabular-nums">
                      <Clock className="h-3.5 w-3.5" />
                      <span>متبقي: {formatCountdown(task.expiresAt, nowMs)}</span>
                    </div>

                    {isGame && (
                      <div className="mt-2.5">
                        <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-600 dark:text-violet-200/80 tabular-nums">
                          <span>التقدم</span>
                          <span>
                            {Math.min(task.progress, task.goalCount)} / {task.goalCount}
                          </span>
                        </div>
                        <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-violet-100 dark:bg-[#2a1f52]">
                          <div
                            className="h-full rounded-full bg-gradient-to-l from-fuchsia-500 to-violet-500 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {task.claimed ? (
                  <div className="mt-3 flex h-10 items-center justify-center gap-1.5 rounded-2xl bg-emerald-500/12 text-xs font-extrabold text-emerald-600 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>تم استلام الجائزة</span>
                  </div>
                ) : (
                  <div className="mt-3 flex gap-2">
                    {!isGame && task.targetUrl && (
                      <button
                        type="button"
                        onClick={() => handleOpenLink(task.targetUrl!)}
                        className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-violet-200 bg-violet-50 text-xs font-extrabold text-violet-700 transition hover:bg-violet-100 active:scale-[0.98] dark:border-[#3c2d73] dark:bg-[#241a4a] dark:text-violet-100"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>{isBot ? "افتح البوت (/start)" : "انضمام"}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleClaim(task)}
                      disabled={busy || (isGame && !gameReady)}
                      className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-l from-amber-300 via-amber-400 to-yellow-300 text-xs font-black text-amber-950 transition hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {busy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <span>{isGame ? (gameReady ? "استلم الجائزة" : "أكمل المطلوب") : "تحقق واستلم"}</span>
                      )}
                    </button>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { ClipboardCheck } from "lucide-react";
import type { TranslationDict } from "./i18n";

interface TasksViewProps {
  t: TranslationDict;
}

export function TasksView({ t }: TasksViewProps) {
  return (
    <div className="space-y-4 pb-28">
      <header className="pt-3">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
          {t.tasksTitle}
        </h1>
      </header>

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
    </div>
  );
}

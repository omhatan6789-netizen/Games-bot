import { ClipboardCheck, Home, ShoppingBag, Trophy, User } from "lucide-react";
import type { TranslationDict } from "./i18n";
import type { TabId } from "./types";

interface BottomNavProps {
  t: TranslationDict;
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
}

export function BottomNav({ t, activeTab, onSelectTab }: BottomNavProps) {
  // DOM order matches the reference video:
  // RTL renders Shop (far right) -> Tasks -> Home -> Top -> Account (far left).
  // LTR renders Shop (far left) -> Tasks -> Home -> Top -> Account (far right).
  const items: Array<{ id: TabId; label: string; icon: typeof Home }> = [
    { id: "shop", label: t.navShop, icon: ShoppingBag },
    { id: "tasks", label: t.navTasks, icon: ClipboardCheck },
    { id: "home", label: t.navHome, icon: Home },
    { id: "top", label: t.navTop, icon: Trophy },
    { id: "account", label: t.navAccount, icon: User },
  ];

  return (
    <nav
      aria-label="Main navigation"
      className="fixed bottom-0 left-0 right-0 z-40 px-3 pb-safe pt-2"
    >
      <div className="mx-auto grid max-w-xl grid-cols-5 items-center gap-1 rounded-[28px] border border-violet-200/80 bg-white/95 p-1.5 shadow-lg backdrop-blur-md dark:border-[#342764] dark:bg-[#140e2a]/95 dark:shadow-black/50">
        {items.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-[52px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[22px] px-1 py-1.5 transition active:scale-95 ${
                active
                  ? "bg-violet-600 text-white shadow-sm dark:bg-violet-500 dark:text-white"
                  : "text-slate-500 hover:text-slate-900 dark:text-violet-200/65 dark:hover:text-white"
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" strokeWidth={active ? 2.4 : 2} />
              <span className="max-w-full truncate text-[11px] font-bold leading-tight whitespace-nowrap">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

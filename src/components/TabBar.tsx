import { Activity, Flame, Settings } from 'lucide-react';

export type AppTab = 'run' | 'review' | 'settings';

interface TabBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
}

export function TabBar({ activeTab, onSelectTab }: TabBarProps) {
  const tabs: Array<{
    id: AppTab;
    label: string;
    icon: typeof Flame;
  }> = [
    { id: 'run', label: '开跑', icon: Flame },
    { id: 'review', label: '复盘', icon: Activity },
    { id: 'settings', label: '设置', icon: Settings },
  ];

  return (
    <nav
      aria-label="主导航"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/80 bg-white/95 backdrop-blur-md safe-bottom dark:border-slate-800 dark:bg-slate-900/95"
    >
      <div className="mx-auto grid max-w-md grid-cols-3">
        {tabs.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelectTab(id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-semibold transition-colors ${
                active
                  ? 'text-[#2563EB] dark:text-blue-400'
                  : 'text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300'
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

import { AlertCircle } from 'lucide-react';
import type {
  NormalizedRunData,
  StoredRunRecord,
  UserSettings,
  WorkoutType,
} from '../../types/run';
import { ReviewDetailView } from './ReviewDetailView';
import { ReviewListView } from './ReviewListView';

export interface RunMetaPatch {
  rpe?: number;
  note?: string;
  workoutTypeOverride?: WorkoutType;
}

interface ReviewPageProps {
  runs: StoredRunRecord[];
  isLoading?: boolean;
  selectedRunId?: string;
  settings: UserSettings;
  onSelectRun: (id: string) => void;
  onBackToList: () => void;
  onDeleteRun: (id: string) => Promise<void>;
  onSaveAiReview: (
    runId: string,
    review: NonNullable<StoredRunRecord['aiReview']>
  ) => Promise<void>;
  onUpdateRunMeta: (runId: string, patch: RunMetaPatch) => Promise<void>;
  onOpenImport: (tab?: 'clipboard' | 'manual' | 'sample') => void;
  onQuickLoadSamples: () => Promise<void>;
  onNavigate: (hash: string) => void;
}

export function ReviewPage({
  runs,
  isLoading = false,
  selectedRunId,
  settings,
  onSelectRun,
  onBackToList,
  onDeleteRun,
  onSaveAiReview,
  onUpdateRunMeta,
  onOpenImport,
  onQuickLoadSamples,
  onNavigate,
}: ReviewPageProps) {
  if (isLoading && runs.length === 0) {
    return (
      <div className="mx-auto max-w-md px-4 pt-6 pb-tabbar space-y-3">
        <div className="h-10 w-36 animate-pulse rounded-2xl bg-white/80 dark:bg-slate-900" />
        <div className="h-44 animate-pulse rounded-3xl bg-white/80 ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800" />
        <div className="h-24 animate-pulse rounded-2xl bg-white/80 ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800" />
      </div>
    );
  }

  const selectedRun = selectedRunId
    ? runs.find((r) => r.id === selectedRunId)
    : undefined;

  if (selectedRunId && !selectedRun) {
    return (
      <div className="mx-auto max-w-md px-4 pt-8 pb-tabbar">
        <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-900/5 space-y-3 dark:bg-slate-900 dark:ring-slate-800">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            未找到该条跑步记录
          </h2>
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            该记录可能已被删除或尚未导入当前设备。
          </p>
          <button
            type="button"
            onClick={onBackToList}
            className="w-full rounded-2xl bg-[#2563EB] py-3 text-sm font-bold text-white active:scale-[0.98]"
          >
            返回复盘列表
          </button>
        </div>
      </div>
    );
  }

  if (selectedRun) {
    return (
      <ReviewDetailView
        run={selectedRun}
        allRuns={runs as NormalizedRunData[]}
        settings={settings}
        onBack={onBackToList}
        onDelete={async (id) => {
          await onDeleteRun(id);
          onBackToList();
        }}
        onSaveAiReview={onSaveAiReview}
        onUpdateRunMeta={onUpdateRunMeta}
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <ReviewListView
      runs={runs}
      settings={settings}
      onSelectRun={onSelectRun}
      onDeleteRun={onDeleteRun}
      onOpenImport={onOpenImport}
      onQuickLoadSamples={onQuickLoadSamples}
      onNavigate={onNavigate}
    />
  );
}

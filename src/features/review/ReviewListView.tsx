import { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Bot,
  ChevronRight,
  List,
  Plus,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import type {
  OverallTone,
  StoredRunRecord,
  UserSettings,
  WorkoutType,
} from '../../types/run';
import {
  formatDateTime,
  formatDistance,
  formatDuration,
  formatPace,
  formatTimeAgo,
} from '../../lib/format';
import {
  WORKOUT_TYPE_LABELS,
  analyzeRun,
  computePersonalRecords,
  computeTrendSummary,
} from '../analyzer';
import { TrendDashboardView } from './TrendDashboardView';

interface ReviewListViewProps {
  runs: StoredRunRecord[];
  settings: UserSettings;
  onSelectRun: (id: string) => void;
  onDeleteRun: (id: string) => Promise<void>;
  onOpenImport: (tab?: 'clipboard' | 'manual' | 'sample') => void;
  onQuickLoadSamples: () => Promise<void>;
  onNavigate: (hash: string) => void;
}

const SOURCE_LABELS: Record<StoredRunRecord['source'], string> = {
  bark: 'Bark 推送',
  clipboard: '剪贴板',
  manual: '手动录入',
  sample: '示例数据',
  file: '文件导入',
};

const TONE_DOT_CLASS: Record<OverallTone, string> = {
  great: 'bg-emerald-500',
  good: 'bg-sky-500',
  caution: 'bg-amber-500',
};

const FILTER_OPTIONS: Array<{ key: 'all' | WorkoutType; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'easy', label: '轻松有氧' },
  { key: 'tempo', label: '稳态节奏' },
  { key: 'long', label: '长距离' },
  { key: 'interval', label: '变速/间歇' },
];

export function ReviewListView({
  runs,
  settings,
  onSelectRun,
  onDeleteRun,
  onOpenImport,
  onQuickLoadSamples,
  onNavigate,
}: ReviewListViewProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const [subView, setSubView] = useState<'list' | 'trends'>('list');
  const [typeFilter, setTypeFilter] = useState<'all' | WorkoutType>('all');

  const prMap = useMemo(() => computePersonalRecords(runs), [runs]);
  const trendSummary = useMemo(
    () => computeTrendSummary(runs, settings),
    [runs, settings]
  );

  const enrichedRuns = useMemo(
    () =>
      runs.map((r) => ({
        run: r,
        analysis: r.analysisSnapshot ?? analyzeRun(r, settings),
      })),
    [runs, settings]
  );

  const filteredRuns = useMemo(() => {
    if (typeFilter === 'all') return enrichedRuns;
    return enrichedRuns.filter((item) => item.analysis.workoutType === typeFilter);
  }, [enrichedRuns, typeFilter]);

  const latestItem = typeFilter === 'all' ? filteredRuns[0] : undefined;
  const listItems = typeFilter === 'all' ? filteredRuns.slice(1) : filteredRuns;

  const handleLoadSamples = async () => {
    setLoadingSample(true);
    try {
      await onQuickLoadSamples();
    } finally {
      setLoadingSample(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 pt-4 pb-tabbar space-y-4">
      {/* 顶栏 */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            跑步复盘
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {runs.length > 0
              ? `本地已保存 ${runs.length} 次 · 累计 ${formatDistance(trendSummary.totalDistanceKm)} km`
              : '从 Apple Watch 快捷指令或 GPX 一键拉取分析'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenImport('clipboard')}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-[#2563EB] px-3.5 py-2.5 text-xs font-bold text-white shadow-sm active:scale-95"
        >
          <Plus className="h-4 w-4" />
          <span>导入数据</span>
        </button>
      </div>

      {/* 本周跑量目标环 + 视图切换 */}
      {runs.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                <Target className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>本周跑量目标</span>
              </div>
              <p className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                {trendSummary.currentWeekKm.toFixed(1)}
                <span className="ml-1 text-xs font-semibold text-slate-400">
                  / {trendSummary.weeklyGoalKm} km
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {trendSummary.goalProgressPct >= 100
                  ? '本周目标已达成！注意保持轻松恢复节奏'
                  : `本周已跑 ${trendSummary.currentWeekRuns} 次 · 距目标还差 ${Math.max(
                      0,
                      trendSummary.weeklyGoalKm - trendSummary.currentWeekKm
                    ).toFixed(1)} km`}
              </p>
            </div>

            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
              <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56">
                <circle
                  cx="28"
                  cy="28"
                  r="22"
                  fill="none"
                  className="stroke-slate-100 dark:stroke-slate-800"
                  strokeWidth="6"
                />
                <circle
                  cx="28"
                  cy="28"
                  r="22"
                  fill="none"
                  stroke={trendSummary.goalProgressPct >= 100 ? '#10B981' : '#2563EB'}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 22}
                  strokeDashoffset={
                    2 * Math.PI * 22 * (1 - trendSummary.goalProgressPct / 100)
                  }
                />
              </svg>
              <span className="absolute text-[11px] font-extrabold text-slate-900 tabular-nums dark:text-white">
                {trendSummary.goalProgressPct}%
              </span>
            </div>
          </div>

          {/* 记录列表 / 趋势洞察 切换栏 */}
          <div className="grid grid-cols-2 rounded-2xl bg-slate-200/75 p-1 text-xs font-semibold dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setSubView('list')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 transition-all ${
                subView === 'list'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>跑步记录 ({runs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubView('trends')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 transition-all ${
                subView === 'trends'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>趋势与 PR 洞察</span>
            </button>
          </div>
        </div>
      )}

      {/* 空态 */}
      {runs.length === 0 && (
        <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-400">
            <Activity className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
            还没有跑步复盘记录
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            跑完后可通过 iOS 快捷指令 + Bark 自动推送，或导入 .gpx / .tcx 文件；现在也可以先载入内置示例体验完整分析视图。
          </p>

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              disabled={loadingSample}
              onClick={handleLoadSamples}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2563EB] py-3.5 text-sm font-bold text-white shadow-md active:scale-[0.98]"
            >
              <Sparkles className="h-4.5 w-4.5" />
              <span>{loadingSample ? '载入中...' : '一键载入 3 条示例跑步数据'}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenImport('clipboard')}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              导入 GPX / TCX / 剪贴板 / 手动录入
            </button>

            <button
              type="button"
              onClick={() => onNavigate('#/settings')}
              className="w-full py-1.5 text-xs font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            >
              查看 iOS 快捷指令 & Bark 配置向导 →
            </button>
          </div>
        </div>
      )}

      {/* 趋势洞察视图 */}
      {runs.length > 0 && subView === 'trends' && (
        <TrendDashboardView
          runs={runs}
          settings={settings}
          onSelectRun={onSelectRun}
        />
      )}

      {/* 记录列表视图 */}
      {runs.length > 0 && subView === 'list' && (
        <div className="space-y-4">
          {/* 类型筛选胶囊 */}
          {runs.length >= 2 && (
            <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setTypeFilter(opt.key)}
                  className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                    typeFilter === opt.key
                      ? 'bg-slate-900 text-white dark:bg-blue-600'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200/80 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {/* 最近一次核心摘要卡片 */}
          {latestItem && (
            <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB] dark:bg-blue-950/70 dark:text-blue-300">
                    最近一次 · {formatTimeAgo(latestItem.run.start)}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {latestItem.analysis.workoutTypeLabel}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="rounded-lg bg-emerald-50 px-1.5 py-0.5 text-[11px] font-extrabold text-emerald-700 tabular-nums dark:bg-emerald-950/60 dark:text-emerald-300">
                    {latestItem.analysis.executionScore}分
                  </span>

                  {confirmDeleteId === latestItem.run.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void onDeleteRun(latestItem.run.id);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-bold text-white"
                      >
                        删除
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label="删除最近一次记录"
                      onClick={() => setConfirmDeleteId(latestItem.run.id)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-50 hover:text-rose-500 dark:text-slate-600 dark:hover:bg-slate-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectRun(latestItem.run.id)}
                className="mt-3 block w-full text-left"
              >
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <p className="text-[11px] text-slate-400">距离 (km)</p>
                    <p className="text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                      {formatDistance(latestItem.run.distanceKm)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">平均配速</p>
                    <p className="text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                      {formatPace(latestItem.run.avgPaceSecPerKm)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">平均心率</p>
                    <p className="text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                      {latestItem.run.summary.avgHr ?? '—'}
                    </p>
                  </div>
                </div>

                <p className="mt-3 rounded-2xl bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
                  {latestItem.analysis.headline}
                </p>

                <div className="mt-3 flex items-center justify-between text-xs font-semibold text-[#2563EB] dark:text-blue-400">
                  <span>查看分段、轨迹与教练建议</span>
                  <ChevronRight className="h-4 w-4" />
                </div>
              </button>
            </div>
          )}

          {/* 历史或筛选列表 */}
          {listItems.length > 0 ? (
            <div className="space-y-2.5">
              {typeFilter === 'all' && (
                <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  更早记录
                </h2>
              )}
              {listItems.map(({ run, analysis }) => {
                const dotClass = TONE_DOT_CLASS[analysis.overallTone];
                const prs = prMap.get(run.id) ?? [];
                return (
                  <div
                    key={run.id}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectRun(run.id)}
                      className="flex flex-1 items-center justify-between text-left min-w-0"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`}
                            aria-hidden="true"
                          />
                          <span className="text-base font-bold text-slate-900 tabular-nums dark:text-white">
                            {formatDistance(run.distanceKm)} km
                          </span>
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                            {WORKOUT_TYPE_LABELS[analysis.workoutType]}
                          </span>
                          {prs.length > 0 && (
                            <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
                              <Award className="h-2.5 w-2.5" />
                              PR
                            </span>
                          )}
                          {run.aiReview && (
                            <span className="inline-flex items-center gap-0.5 rounded-md bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-600 dark:bg-violet-950/60 dark:text-violet-300">
                              <Bot className="h-2.5 w-2.5" />
                              AI
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate pl-3.5 text-xs text-slate-400">
                          {formatDateTime(run.start)} · {formatDuration(run.durationSec)} ·{' '}
                          {SOURCE_LABELS[run.source]}
                        </p>
                      </div>

                      <div className="ml-2 text-right shrink-0">
                        <p className="text-sm font-bold text-slate-800 tabular-nums dark:text-slate-100">
                          {formatPace(run.avgPaceSecPerKm)}
                        </p>
                        <p className="text-[11px] text-slate-400 tabular-nums">
                          {run.summary.avgHr ? `${run.summary.avgHr} bpm` : `${analysis.executionScore}分`}
                        </p>
                      </div>
                    </button>

                    {confirmDeleteId === run.id ? (
                      <div className="ml-1 flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-xl bg-slate-100 px-2 py-1.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void onDeleteRun(run.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-xl bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
                        >
                          删除
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label="删除该条记录"
                        onClick={() => setConfirmDeleteId(run.id)}
                        className="ml-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-300 hover:bg-slate-50 hover:text-rose-500 dark:text-slate-600 dark:hover:bg-slate-800"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            !latestItem && (
              <div className="rounded-2xl bg-white p-6 text-center text-xs text-slate-400 ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
                当前筛选分类下暂无跑步记录
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

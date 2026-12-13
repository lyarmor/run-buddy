import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BatteryCharging,
  Gauge,
  Info,
  NotebookPen,
  Share2,
  Sparkles,
  Target,
  Trash2,
  Zap,
} from 'lucide-react';
import type {
  NormalizedRunData,
  StoredRunRecord,
  UserSettings,
  WorkoutType,
} from '../../types/run';
import {
  formatDateTime,
  formatDistance,
  formatDuration,
  formatPace,
} from '../../lib/format';
import {
  WORKOUT_TYPE_LABELS,
  analyzeRun,
  computePersonalRecords,
} from '../analyzer';
import { AiCoachPanel } from './AiCoachPanel';
import type { RunMetaPatch } from './ReviewPage';
import { SharePosterModal } from './SharePosterModal';
import { HrZonesChart } from './charts/HrZonesChart';
import { PaceHrTrendChart } from './charts/PaceHrTrendChart';
import { RouteSparklineCard } from './charts/RouteSparklineCard';
import { SplitsBreakdownCard } from './charts/SplitsBreakdownCard';

interface ReviewDetailViewProps {
  run: StoredRunRecord;
  allRuns: NormalizedRunData[];
  settings: UserSettings;
  onBack: () => void;
  onDelete: (id: string) => Promise<void>;
  onSaveAiReview: (
    runId: string,
    review: NonNullable<StoredRunRecord['aiReview']>
  ) => Promise<void>;
  onUpdateRunMeta: (runId: string, patch: RunMetaPatch) => Promise<void>;
  onNavigate: (hash: string) => void;
}

const RPE_OPTIONS = [
  { rpe: 3, label: '很轻松', desc: '呼吸平缓' },
  { rpe: 5, label: '舒适有氧', desc: '可说短句' },
  { rpe: 7, label: '有点吃力', desc: '呼吸加快' },
  { rpe: 9, label: '极限力竭', desc: '非常酸喘' },
] as const;

const WORKOUT_TYPE_CHOICES: Array<{ type: WorkoutType; label: string }> = [
  { type: 'easy', label: WORKOUT_TYPE_LABELS.easy },
  { type: 'tempo', label: WORKOUT_TYPE_LABELS.tempo },
  { type: 'interval', label: WORKOUT_TYPE_LABELS.interval },
  { type: 'long', label: WORKOUT_TYPE_LABELS.long },
  { type: 'recovery', label: WORKOUT_TYPE_LABELS.recovery },
];

export function ReviewDetailView({
  run,
  allRuns,
  settings,
  onBack,
  onDelete,
  onSaveAiReview,
  onUpdateRunMeta,
  onNavigate,
}: ReviewDetailViewProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [posterOpen, setPosterOpen] = useState(false);
  const [editingType, setEditingType] = useState(false);
  const [noteInput, setNoteInput] = useState(run.note ?? '');

  useEffect(() => {
    setConfirmDelete(false);
    setEditingType(false);
    setNoteInput(run.note ?? '');
  }, [run.id, run.note]);

  const analysis = useMemo(() => analyzeRun(run, settings), [run, settings]);
  const prs = useMemo(() => {
    const map = computePersonalRecords(allRuns);
    return map.get(run.id) ?? [];
  }, [allRuns, run.id]);

  const toneStyle =
    analysis.overallTone === 'great'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-950 dark:bg-emerald-950/40 dark:border-emerald-900/60 dark:text-emerald-200'
      : analysis.overallTone === 'good'
        ? 'bg-sky-50 border-sky-200 text-sky-950 dark:bg-sky-950/40 dark:border-sky-900/60 dark:text-sky-200'
        : 'bg-amber-50 border-amber-200 text-amber-950 dark:bg-amber-950/40 dark:border-amber-900/60 dark:text-amber-200';

  const scoreColor =
    analysis.executionScore >= 85
      ? '#10B981'
      : analysis.executionScore >= 70
        ? '#0EA5E9'
        : '#F59E0B';

  const loadLabelMap = {
    light: '轻松负荷',
    moderate: '适中训练',
    high: '高负荷刺激',
    intense: '极高强度',
  } as const;

  const optionalStats = [
    { label: '用时', value: formatDuration(run.durationSec) },
    run.kcal !== undefined ? { label: '热量', value: `${run.kcal} kcal` } : null,
    run.summary.avgStrideM !== undefined
      ? { label: '步幅', value: `${run.summary.avgStrideM} m` }
      : null,
    run.summary.avgGctMs !== undefined
      ? { label: '触地时间', value: `${run.summary.avgGctMs} ms` }
      : null,
    run.summary.avgVoCm !== undefined
      ? { label: '垂直振幅', value: `${run.summary.avgVoCm} cm` }
      : null,
    run.summary.avgPowerW !== undefined
      ? { label: '功率', value: `${run.summary.avgPowerW} W` }
      : null,
  ].filter(Boolean) as Array<{ label: string; value: string }>;

  const handleSaveNote = async () => {
    const trimmed = noteInput.trim().slice(0, 300);
    if ((trimmed || undefined) === (run.note || undefined)) return;
    await onUpdateRunMeta(run.id, { note: trimmed || undefined });
  };

  return (
    <div className="mx-auto max-w-md px-4 pt-3 pb-tabbar space-y-4">
      {/* 顶部返回与分享栏 */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs ring-1 ring-slate-900/5 active:scale-95 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>复盘列表</span>
        </button>

        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {formatDateTime(run.start)}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPosterOpen(true)}
            aria-label="生成分享海报"
            className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-[#2563EB] active:scale-95 dark:bg-blue-950/60 dark:text-blue-300"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>海报</span>
          </button>

          {confirmDelete ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-xl bg-slate-100 px-2 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void onDelete(run.id)}
                className="rounded-xl bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white"
              >
                确认
              </button>
            </div>
          ) : (
            <button
              type="button"
              aria-label="删除本次记录"
              onClick={() => setConfirmDelete(true)}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-slate-400 ring-1 ring-slate-900/5 hover:text-rose-600 dark:bg-slate-900 dark:ring-slate-800"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* 降级或默认心率基准提示 */}
      {(analysis.degradedReasons.length > 0 || analysis.hrProfile.isDefaultAge) && (
        <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-600 space-y-1 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          {analysis.degradedReasons.map((reason) => (
            <p key={reason} className="flex items-start gap-1.5">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>{reason}</span>
            </p>
          ))}
          {analysis.hrProfile.isDefaultAge && (
            <p className="flex items-center justify-between gap-2 text-amber-700 dark:text-amber-300">
              <span>当前按默认年龄 30 岁估算心率区间，填一次真实年龄更准。</span>
              <button
                type="button"
                onClick={() => onNavigate('#/settings')}
                className="shrink-0 font-bold underline"
              >
                去设置
              </button>
            </p>
          )}
        </div>
      )}

      {/* 1. 训练类型 + 执行评分 + 一句话总评 + 4 格核心指标 */}
      <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 space-y-3.5 dark:bg-slate-900 dark:ring-slate-800">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEditingType((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 active:scale-95 dark:bg-slate-800 dark:text-slate-200"
              title="点击可手动修正训练类型"
            >
              <span>{analysis.workoutTypeLabel}</span>
              <span className="text-[10px] font-normal text-slate-400">修改</span>
            </button>
            {prs.map((pr) => (
              <span
                key={pr.id}
                className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
              >
                <Award className="h-3 w-3" />
                {pr.label}
              </span>
            ))}
          </div>

          {/* 综合执行评分小环 */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="relative flex h-10 w-10 items-center justify-center">
              <svg className="h-10 w-10 -rotate-90" viewBox="0 0 40 40">
                <circle
                  cx="20"
                  cy="20"
                  r="16"
                  fill="none"
                  className="stroke-slate-100 dark:stroke-slate-800"
                  strokeWidth="4"
                />
                <circle
                  cx="20"
                  cy="20"
                  r="16"
                  fill="none"
                  stroke={scoreColor}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 16}
                  strokeDashoffset={
                    2 * Math.PI * 16 * (1 - analysis.executionScore / 100)
                  }
                />
              </svg>
              <span className="absolute text-[11px] font-extrabold text-slate-900 tabular-nums dark:text-white">
                {analysis.executionScore}
              </span>
            </div>
            <span className="text-[10px] font-medium text-slate-400">执行分</span>
          </div>
        </div>

        {editingType && (
          <div className="flex flex-wrap gap-1.5 rounded-2xl bg-slate-50 p-2.5 dark:bg-slate-800/70">
            {WORKOUT_TYPE_CHOICES.map((opt) => (
              <button
                key={opt.type}
                type="button"
                onClick={async () => {
                  await onUpdateRunMeta(run.id, { workoutTypeOverride: opt.type });
                  setEditingType(false);
                }}
                className={`rounded-xl px-2.5 py-1 text-[11px] font-semibold ${
                  analysis.workoutType === opt.type
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        <div className={`rounded-2xl border px-3.5 py-3 text-sm font-semibold leading-relaxed ${toneStyle}`}>
          {analysis.headline}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <p className="text-[11px] font-medium text-slate-400">距离</p>
            <p className="mt-0.5 text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
              {formatDistance(run.distanceKm)}
              <span className="ml-1 text-xs font-semibold text-slate-500">km</span>
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <p className="text-[11px] font-medium text-slate-400">平均配速</p>
            <p className="mt-0.5 text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
              {formatPace(run.avgPaceSecPerKm)}
              <span className="ml-1 text-xs font-semibold text-slate-500">/km</span>
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <p className="text-[11px] font-medium text-slate-400">平均心率</p>
            <p className="mt-0.5 text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
              {run.summary.avgHr ?? '—'}
              {run.summary.avgHr !== undefined && (
                <span className="ml-1 text-xs font-semibold text-slate-500">bpm</span>
              )}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/70">
            <p className="text-[11px] font-medium text-slate-400">平均步频</p>
            <p className="mt-0.5 text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
              {run.summary.avgCadence ?? '—'}
              {run.summary.avgCadence !== undefined && (
                <span className="ml-1 text-xs font-semibold text-slate-500">spm</span>
              )}
            </p>
          </div>
        </div>

        {/* 科学体能三联卡片：有氧效率 EF / 训练负荷 TRIMP / 恢复窗口 */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-2.5 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-400">
              <Gauge className="h-3 w-3 text-emerald-500" />
              <span>有氧效率 EF</span>
            </div>
            <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
              {analysis.aerobicEf ?? '—'}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-400 tabular-nums">
              {analysis.equivPace150Sec
                ? `150bpm≈${formatPace(analysis.equivPace150Sec)}`
                : '需心率数据'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-2.5 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-400">
              <Zap className="h-3 w-3 text-amber-500" />
              <span>训练负荷</span>
            </div>
            <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
              {analysis.trimp} <span className="text-[10px] font-medium text-slate-400">TRIMP</span>
            </p>
            <p className="mt-0.5 text-[10px] text-slate-400">
              {loadLabelMap[analysis.loadLevel]}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-2.5 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-400">
              <BatteryCharging className="h-3 w-3 text-sky-500" />
              <span>建议恢复</span>
            </div>
            <p className="mt-1 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
              {analysis.recoveryHours} <span className="text-[10px] font-medium text-slate-400">小时</span>
            </p>
            <p className="mt-0.5 text-[10px] text-slate-400">下一次高强度前</p>
          </div>
        </div>

        {optionalStats.length > 0 && (
          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            {optionalStats.map((st) => (
              <span
                key={st.label}
                className="rounded-xl bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300"
              >
                {st.label} {st.value}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 2. 离线轨迹（若有） + 配速心率走势 + 分段配速 + 心率区间 */}
      {run.routePoints && run.routePoints.length >= 4 && (
        <RouteSparklineCard
          routePoints={run.routePoints}
          distanceKm={run.distanceKm}
        />
      )}

      <PaceHrTrendChart
        paceSeries={run.series.paceSecPerKm}
        hrSeries={run.series.hr}
      />

      <SplitsBreakdownCard splits={analysis.splits} />

      <HrZonesChart
        zones={analysis.hrZones}
        hrProfile={analysis.hrProfile}
        hasHrData={run.series.hr.length > 0}
      />

      {/* 3. 本次做得不太好的地方 */}
      <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 space-y-3 dark:bg-slate-900 dark:ring-slate-800">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
            <AlertCircle className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            本次做得不太好的地方
          </h3>
        </div>

        {analysis.issues.length === 0 ? (
          <p className="rounded-2xl bg-emerald-50/70 p-3 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
            本次未发现明显配速失控、心脏漂移或跑姿冲击问题，节奏控制很扎实！
          </p>
        ) : (
          <div className="space-y-2.5">
            {analysis.issues.map((issue) => (
              <div
                key={issue.id}
                className="rounded-2xl border border-amber-100 bg-amber-50/50 p-3 dark:border-amber-900/50 dark:bg-amber-950/30"
              >
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {issue.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {issue.detail}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. 本次亮点 */}
      <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 space-y-3 dark:bg-slate-900 dark:ring-slate-800">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <Award className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">本次亮点</h3>
        </div>

        <div className="space-y-2.5">
          {analysis.highlights.map((hl) => (
            <div
              key={hl.id}
              className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/30"
            >
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {hl.title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {hl.detail}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 5. 下次跑步建议 */}
      <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 space-y-3 dark:bg-slate-900 dark:ring-slate-800">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
            <Target className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            下次跑步建议
          </h3>
        </div>

        <div className="space-y-2.5">
          {analysis.nextRunTips.map((tip) => (
            <div
              key={tip.id}
              className="rounded-2xl border border-sky-100 bg-sky-50/50 p-3 dark:border-sky-900/50 dark:bg-sky-950/30"
            >
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {tip.title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {tip.target}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 6. 跑后主观体感 RPE 与随手记 */}
      <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 space-y-3 dark:bg-slate-900 dark:ring-slate-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <NotebookPen className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                体感 RPE 与随手记
              </h3>
              <p className="text-[11px] text-slate-400">
                记录当时天气/脚感，AI 教练提示词会自动引用
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {RPE_OPTIONS.map((opt) => {
            const active = run.rpe === opt.rpe;
            return (
              <button
                key={opt.rpe}
                type="button"
                onClick={() =>
                  void onUpdateRunMeta(run.id, {
                    rpe: active ? undefined : opt.rpe,
                  })
                }
                className={`rounded-2xl border p-2 text-center transition-all ${
                  active
                    ? 'border-[#2563EB] bg-blue-50 text-[#2563EB] dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-100 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300'
                }`}
              >
                <p className="text-[11px] font-bold">{opt.label}</p>
                <p className="text-[9px] text-slate-400">{opt.desc}</p>
              </button>
            );
          })}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            maxLength={300}
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            onBlur={() => void handleSaveNote()}
            placeholder="写一句跑步笔记（如：降温风大、穿新跑鞋、左膝微酸）"
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={() => void handleSaveNote()}
            className="shrink-0 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white active:scale-95 dark:bg-slate-700"
          >
            保存
          </button>
        </div>
      </div>

      {/* 7. 双轨多场景 AI 教练扩展 */}
      <AiCoachPanel
        run={run}
        analysis={analysis}
        settings={settings}
        recentRuns={allRuns}
        onSaveAiReview={onSaveAiReview}
        onNavigate={onNavigate}
      />

      {/* 8. 底部顺手做 3 分钟跑后拉伸 */}
      <button
        type="button"
        onClick={() => onNavigate('#/run?mode=cooldown')}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 py-4 text-sm font-bold text-white shadow-md active:scale-[0.98]"
      >
        <Sparkles className="h-4.5 w-4.5" />
        <span>顺手做 3 分钟跑后静态拉伸</span>
      </button>

      <SharePosterModal
        isOpen={posterOpen}
        run={run}
        analysis={analysis}
        prs={prs}
        onClose={() => setPosterOpen(false)}
      />
    </div>
  );
}

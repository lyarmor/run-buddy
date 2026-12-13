import { useMemo } from 'react';
import {
  AlertTriangle,
  Award,
  Flame,
  TrendingUp,
} from 'lucide-react';
import type {
  PersonalRecordBadge,
  StoredRunRecord,
  UserSettings,
} from '../../types/run';
import { formatPace } from '../../lib/format';
import { computePersonalRecords, computeTrendSummary } from '../analyzer';

interface TrendDashboardViewProps {
  runs: StoredRunRecord[];
  settings: UserSettings;
  onSelectRun: (id: string) => void;
}

export function TrendDashboardView({
  runs,
  settings,
  onSelectRun,
}: TrendDashboardViewProps) {
  const trend = useMemo(
    () => computeTrendSummary(runs, settings),
    [runs, settings]
  );
  const prMap = useMemo(() => computePersonalRecords(runs), [runs]);

  const prCards = useMemo(() => {
    const items: Array<{ runId: string; badge: PersonalRecordBadge; date: string }> = [];
    for (const r of runs) {
      const badges = prMap.get(r.id);
      if (!badges) continue;
      for (const b of badges) {
        items.push({ runId: r.id, badge: b, date: r.start.slice(0, 10) });
      }
    }
    return items;
  }, [prMap, runs]);

  const maxWeeklyKm = Math.max(
    trend.weeklyGoalKm,
    ...trend.weeklyBuckets.map((b) => b.distanceKm),
    5
  );

  // EF Sparkline geometry
  const efPoints = trend.efTrend;
  const efMin = efPoints.length > 0 ? Math.min(...efPoints.map((p) => p.ef)) : 1.0;
  const efMax = efPoints.length > 0 ? Math.max(...efPoints.map((p) => p.ef)) : 1.5;
  const efSpan = Math.max(0.08, efMax - efMin);

  return (
    <div className="space-y-4">
      {/* 1. 近 4 周跑量柱状图 */}
      <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              近 4 周跑量负荷走势
            </h2>
            <p className="text-[11px] text-slate-400">
              周目标 {trend.weeklyGoalKm} km · 虚线为设定周目标
            </p>
          </div>
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB] tabular-nums dark:bg-blue-950/60 dark:text-blue-300">
            本周 {trend.currentWeekKm.toFixed(1)} km
          </span>
        </div>

        <div className="relative mt-4">
          {/* 周目标参考线 */}
          <div
            className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-blue-400/60"
            style={{
              bottom: `${Math.min(92, Math.round((trend.weeklyGoalKm / maxWeeklyKm) * 100) * 0.8 + 22)}px`,
            }}
          />

          <div className="grid grid-cols-4 gap-3 pt-2">
            {trend.weeklyBuckets.map((bucket, idx) => {
              const isCurrent = idx === 3;
              const barH = Math.max(
                bucket.distanceKm > 0 ? 8 : 3,
                Math.round((bucket.distanceKm / maxWeeklyKm) * 86)
              );
              return (
                <div key={bucket.weekLabel} className="flex flex-col items-center">
                  <span className="mb-1 text-[11px] font-bold text-slate-700 tabular-nums dark:text-slate-200">
                    {bucket.distanceKm > 0 ? bucket.distanceKm.toFixed(1) : '0'}
                  </span>
                  <div className="flex h-24 w-full items-end justify-center rounded-xl bg-slate-50 px-2 pb-1 dark:bg-slate-800/60">
                    <div
                      className={`w-7 rounded-t-lg transition-all duration-300 ${
                        isCurrent
                          ? 'bg-[#2563EB]'
                          : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                      style={{ height: `${barH}px` }}
                    />
                  </div>
                  <span
                    className={`mt-1.5 text-[11px] font-semibold ${
                      isCurrent
                        ? 'text-[#2563EB] dark:text-blue-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {bucket.weekLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {trend.weeklyLoadWarning && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50/90 px-3 py-2.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>{trend.weeklyLoadWarning}</span>
          </div>
        )}
      </div>

      {/* 2. 有氧效率 EF 进化曲线 */}
      <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <TrendingUp className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                有氧效率 (EF) 进化趋势
              </h2>
              <p className="text-[11px] text-slate-400">
                同样心率下跑得越快，EF 越高（单位 m/min/bpm）
              </p>
            </div>
          </div>

          {trend.efDeltaPct !== undefined && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                trend.efDeltaPct >= 0
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              {trend.efDeltaPct >= 0 ? `+${trend.efDeltaPct}%` : `${trend.efDeltaPct}%`}
            </span>
          )}
        </div>

        {efPoints.length < 2 ? (
          <p className="mt-3 rounded-2xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
            需至少 2 次带心率的 2km+ 跑步记录，即可追踪你的有氧体能进化曲线。
          </p>
        ) : (
          <div className="mt-3">
            <svg
              viewBox="0 0 320 116"
              className="w-full overflow-visible"
              role="img"
              aria-label="有氧效率 EF 变化趋势图"
            >
              {(() => {
                const padX = 24;
                const padY = 18;
                const usableW = 320 - padX * 2;
                const usableH = 116 - padY * 2;
                const pts = efPoints.map((pt, idx) => {
                  const x =
                    padX +
                    (efPoints.length === 1
                      ? usableW / 2
                      : (idx / (efPoints.length - 1)) * usableW);
                  const ratio = (pt.ef - efMin) / efSpan;
                  const y = padY + (1 - ratio) * usableH;
                  return { ...pt, x, y };
                });
                const d = pts
                  .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                  .join(' ');
                return (
                  <>
                    <line
                      x1={padX}
                      y1={padY + usableH / 2}
                      x2={320 - padX}
                      y2={padY + usableH / 2}
                      stroke="#CBD5E1"
                      strokeOpacity="0.4"
                      strokeDasharray="3 3"
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {pts.map((p) => (
                      <g key={p.runId}>
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r="4"
                          fill="#10B981"
                          stroke="#FFFFFF"
                          strokeWidth="1.5"
                        />
                        <text
                          x={p.x}
                          y={p.y - 8}
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight="700"
                          fill="#10B981"
                        >
                          {p.ef.toFixed(2)}
                        </text>
                        <text
                          x={p.x}
                          y={112}
                          textAnchor="middle"
                          fontSize="8.5"
                          fill="#94A3B8"
                        >
                          {p.dateLabel}
                        </text>
                      </g>
                    ))}
                  </>
                );
              })()}
            </svg>
            <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
              最近一次 EF {efPoints[efPoints.length - 1].ef.toFixed(2)}（均速{' '}
              {formatPace(efPoints[efPoints.length - 1].avgPaceSec)} · 均心率{' '}
              {efPoints[efPoints.length - 1].avgHr} bpm）
            </p>
          </div>
        )}
      </div>

      {/* 3. 80/20 训练强度结构 */}
      {trend.lowIntensityPct !== undefined && trend.highIntensityPct !== undefined && (
        <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                <Flame className="h-4 w-4" />
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                80/20 黄金强度极化分布
              </h2>
            </div>
            <span className="text-xs font-bold text-slate-600 tabular-nums dark:text-slate-300">
              {trend.lowIntensityPct}% / {trend.highIntensityPct}%
            </span>
          </div>

          <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full bg-sky-500 transition-all"
              style={{ width: `${trend.lowIntensityPct}%` }}
            />
            <div
              className="h-full bg-amber-500 transition-all"
              style={{ width: `${trend.highIntensityPct}%` }}
            />
          </div>

          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {trend.lowIntensityPct >= 70
              ? '低强度有氧（Z1–Z3）占比较高，非常符合科学的 80/20 黄金耐力训练比例。'
              : '近期 Z4–Z5 高强度占比偏高，建议穿插更多轻松慢跑打牢有氧底座并预防伤病。'}
          </p>
        </div>
      )}

      {/* 4. 个人最佳 PR 勋章榜 */}
      {prCards.length > 0 && (
        <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800 space-y-3">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
              <Award className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                个人最佳记录勋章 (PR)
              </h2>
              <p className="text-[11px] text-slate-400">点击任意勋章查看对应复盘</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {prCards.map(({ runId, badge, date }) => (
              <button
                key={`${runId}-${badge.id}`}
                type="button"
                onClick={() => onSelectRun(runId)}
                className="rounded-2xl border border-amber-100 bg-amber-50/50 p-3 text-left transition-transform active:scale-[0.98] dark:border-amber-900/50 dark:bg-amber-950/30"
              >
                <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                  {badge.label}
                </p>
                <p className="mt-0.5 text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {badge.detail}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-400">{date}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

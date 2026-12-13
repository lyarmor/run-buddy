import { Flag } from 'lucide-react';
import type { VirtualSplit } from '../../../types/run';
import { formatPace } from '../../../lib/format';

interface SplitsBreakdownCardProps {
  splits: VirtualSplit[];
}

export function SplitsBreakdownCard({ splits }: SplitsBreakdownCardProps) {
  if (splits.length < 2) return null;

  const paces = splits.map((s) => s.paceSecPerKm);
  const fastestPace = Math.min(...paces);
  const slowestPace = Math.max(...paces);
  const span = Math.max(15, slowestPace - fastestPace);

  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
            <Flag className="h-3.5 w-3.5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              分段配速明细
            </h3>
            <p className="text-[11px] text-slate-400">
              按里程采样估算 · 越长代表配速越快
            </p>
          </div>
        </div>
        <span className="text-[11px] font-medium text-slate-400 tabular-nums">
          共 {splits.length} 段
        </span>
      </div>

      <div className="mt-3 space-y-2">
        {splits.map((sp) => {
          // Faster pace -> wider bar (min 30%, max 100%)
          const barPct = Math.round(
            30 + ((slowestPace - sp.paceSecPerKm) / span) * 70
          );
          const barColor = sp.isFastest
            ? 'bg-emerald-500'
            : sp.isSlowest
              ? 'bg-amber-500'
              : 'bg-sky-500';
          const deltaText =
            sp.deltaSec === 0
              ? '均速'
              : sp.deltaSec < 0
                ? `快 ${Math.abs(sp.deltaSec)}s`
                : `慢 ${sp.deltaSec}s`;

          return (
            <div key={sp.index} className="flex items-center gap-2 text-xs">
              <span className="w-16 shrink-0 font-semibold text-slate-600 tabular-nums dark:text-slate-300">
                {sp.label}
              </span>
              <span className="w-12 shrink-0 font-bold text-slate-900 tabular-nums dark:text-slate-100">
                {formatPace(sp.paceSecPerKm)}
              </span>

              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full ${barColor}`}
                  style={{ width: `${Math.max(24, Math.min(100, barPct))}%` }}
                />
              </div>

              <span className="w-12 shrink-0 text-right text-[11px] font-medium text-slate-400 tabular-nums">
                {sp.avgHr ? `${sp.avgHr}bpm` : deltaText}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

import type { HrProfile, HrZoneStat } from '../../../types/run';

interface HrZonesChartProps {
  zones: HrZoneStat[];
  hrProfile: HrProfile;
  hasHrData: boolean;
}

export function HrZonesChart({ zones, hrProfile, hasHrData }: HrZonesChartProps) {
  if (!hasHrData) {
    return (
      <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          心率区间分布
        </h3>
        <p className="mt-2 rounded-2xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
          本次跑步未采集到心率样本。佩戴 Apple Watch 记录并授权快捷指令读取心率后，可展示 5 区间心率分布。
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          5 区间心率分布
        </h3>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          {hrProfile.method === 'karvonen' ? 'Karvonen 储备心率法' : 'Tanaka 估算公式'} · 上限{' '}
          {hrProfile.maxHr} bpm
        </span>
      </div>

      {/* 原生 SVG 堆叠比例条 */}
      <div className="mt-3">
        <svg
          viewBox="0 0 320 20"
          className="h-4 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
          role="img"
          aria-label="心率区间占比条形图"
        >
          {(() => {
            let offsetX = 0;
            return zones.map((z) => {
              const width = (z.percent / 100) * 320;
              const x = offsetX;
              offsetX += width;
              if (width <= 0) return null;
              return (
                <rect
                  key={z.zone}
                  x={x}
                  y={0}
                  width={width}
                  height={20}
                  fill={z.color}
                />
              );
            });
          })()}
        </svg>
      </div>

      {/* 各区间明细 */}
      <div className="mt-3.5 space-y-2.5">
        {zones.map((z) => (
          <div key={z.zone} className="space-y-0.5">
            <div className="flex items-center gap-2.5 text-xs">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: z.color }}
              />
              <span className="w-24 shrink-0 font-semibold text-slate-700 dark:text-slate-200">
                {z.label}
              </span>
              <span className="w-16 shrink-0 text-[11px] text-slate-400 tabular-nums">
                {z.minBpm}–{z.maxBpm}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${z.percent}%`,
                    backgroundColor: z.color,
                  }}
                />
              </div>
              <span className="w-10 shrink-0 text-right font-bold text-slate-700 tabular-nums dark:text-slate-200">
                {z.percent}%
              </span>
            </div>
            <p className="pl-5 text-[10px] text-slate-400">{z.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

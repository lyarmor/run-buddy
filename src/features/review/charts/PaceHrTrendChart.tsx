import { useState, type PointerEvent as ReactPointerEvent } from 'react';
import { formatPace } from '../../../lib/format';

interface PaceHrTrendChartProps {
  paceSeries: number[];
  hrSeries: number[];
}

function downsample(values: number[], maxPoints = 90): number[] {
  if (values.length <= maxPoints) return values;
  const step = (values.length - 1) / (maxPoints - 1);
  const result: number[] = [];
  for (let i = 0; i < maxPoints; i += 1) {
    result.push(values[Math.round(i * step)]);
  }
  return result;
}

interface ChartPoint {
  x: number;
  y: number;
  value: number;
}

function computeChartPoints(
  values: number[],
  width: number,
  height: number,
  padX: number,
  padY: number,
  minVal: number,
  maxVal: number,
  invertY = false
): ChartPoint[] {
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;
  const span = maxVal - minVal || 1;

  return values.map((val, idx) => {
    const x =
      values.length === 1
        ? padX + usableW / 2
        : padX + (idx / (values.length - 1)) * usableW;
    const ratio = (val - minVal) / span;
    const y = invertY
      ? padY + ratio * usableH
      : padY + (1 - ratio) * usableH;
    return { x, y, value: val };
  });
}

function pointsToLinePath(points: ChartPoint[]): string {
  return points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(' ');
}

function pointsToAreaPath(
  points: ChartPoint[],
  bottomY: number
): string {
  if (points.length < 2) return '';
  const line = pointsToLinePath(points);
  const last = points[points.length - 1];
  const first = points[0];
  return `${line} L${last.x.toFixed(1)},${bottomY.toFixed(1)} L${first.x.toFixed(1)},${bottomY.toFixed(1)} Z`;
}

export function PaceHrTrendChart({ paceSeries, hrSeries }: PaceHrTrendChartProps) {
  const hasPace = paceSeries.length >= 2;
  const hasHr = hrSeries.length >= 2;
  const [layer, setLayer] = useState<'both' | 'pace' | 'hr'>('both');
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);

  if (!hasPace && !hasHr) {
    return (
      <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          配速与心率趋势
        </h3>
        <p className="mt-2 rounded-2xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
          分时采样点不足 2 个，暂不绘制折线趋势图（不影响基础平均指标复盘）。
        </p>
      </div>
    );
  }

  const showPace = hasPace && (layer === 'both' || layer === 'pace' || !hasHr);
  const showHr = hasHr && (layer === 'both' || layer === 'hr' || !hasPace);

  const sampledPace = downsample(paceSeries);
  const sampledHr = downsample(hrSeries);

  const paceMinRaw = sampledPace.length > 0 ? Math.min(...sampledPace) : 300;
  const paceMaxRaw = sampledPace.length > 0 ? Math.max(...sampledPace) : 420;
  const pacePad = Math.max(12, Math.round((paceMaxRaw - paceMinRaw) * 0.15));
  const paceMin = Math.max(120, paceMinRaw - pacePad);
  const paceMax = Math.min(1200, paceMaxRaw + pacePad);

  const hrMinRaw = sampledHr.length > 0 ? Math.min(...sampledHr) : 120;
  const hrMaxRaw = sampledHr.length > 0 ? Math.max(...sampledHr) : 170;
  const hrPad = Math.max(8, Math.round((hrMaxRaw - hrMinRaw) * 0.15));
  const hrMin = Math.max(40, hrMinRaw - hrPad);
  const hrMax = Math.min(230, hrMaxRaw + hrPad);

  const W = 340;
  const H = 176;
  const padX = 40;
  const padY = 18;
  const midX = W / 2;
  const bottomY = H - padY;

  const pacePoints = showPace
    ? computeChartPoints(sampledPace, W, H, padX, padY, paceMin, paceMax, true)
    : [];
  const hrPoints = showHr
    ? computeChartPoints(sampledHr, W, H, padX, padY, hrMin, hrMax, false)
    : [];

  const pacePath = pointsToLinePath(pacePoints);
  const paceArea = pointsToAreaPath(pacePoints, bottomY);
  const hrPath = pointsToLinePath(hrPoints);
  const hrArea = pointsToAreaPath(hrPoints, bottomY);

  const updatePointerRatio = (e: ReactPointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * W;
    const usableW = W - padX * 2;
    const ratio = Math.max(0, Math.min(1, (svgX - padX) / usableW));
    setHoverRatio(ratio);
  };

  const activePacePt =
    hoverRatio !== null && pacePoints.length > 0
      ? pacePoints[Math.round(hoverRatio * (pacePoints.length - 1))]
      : null;
  const activeHrPt =
    hoverRatio !== null && hrPoints.length > 0
      ? hrPoints[Math.round(hoverRatio * (hrPoints.length - 1))]
      : null;
  const activeCursorX =
    hoverRatio !== null ? padX + hoverRatio * (W - padX * 2) : null;

  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          配速与心率走势
        </h3>
        {hasPace && hasHr && (
          <div className="flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold dark:bg-slate-800">
            {(
              [
                ['both', '双曲线'],
                ['pace', '配速'],
                ['hr', '心率'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setLayer(key)}
                className={`rounded-lg px-2 py-1 transition-all ${
                  layer === key
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 交互读数条 */}
      {hoverRatio !== null ? (
        <div className="mt-2 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">
          <span className="font-semibold text-slate-500 dark:text-slate-400">
            进度 {Math.round(hoverRatio * 100)}%
          </span>
          <div className="flex items-center gap-3 font-bold">
            {activePacePt && (
              <span className="text-sky-600 dark:text-sky-400">
                配速 {formatPace(activePacePt.value)}
              </span>
            )}
            {activeHrPt && (
              <span className="text-rose-500 dark:text-rose-400">
                心率 {Math.round(activeHrPt.value)} bpm
              </span>
            )}
          </div>
        </div>
      ) : (
        <p className="mt-1.5 text-[11px] text-slate-400">
          点击或横向轻扫曲线可查看分段配速与心率数值
        </p>
      )}

      <div className="mt-1.5">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full overflow-visible select-none"
          role="img"
          aria-label="配速与心率趋势折线图"
          onPointerDown={updatePointerRatio}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === 'mouse') {
              updatePointerRatio(e);
            }
          }}
          onPointerUp={() => setHoverRatio(null)}
          onPointerLeave={() => setHoverRatio(null)}
          onPointerCancel={() => setHoverRatio(null)}
        >
          <defs>
            <linearGradient id="paceAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="hrAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* 水平参考网格线 */}
          {[0.2, 0.5, 0.8].map((r) => {
            const y = padY + r * (H - padY * 2);
            return (
              <line
                key={r}
                x1={padX}
                y1={y}
                x2={W - padX}
                y2={y}
                stroke="#E2E8F0"
                strokeWidth="1"
              />
            );
          })}

          {/* 50% 半程中点竖虚线 */}
          <line
            x1={midX}
            y1={padY}
            x2={midX}
            y2={bottomY}
            stroke="#CBD5E1"
            strokeWidth="1.2"
            strokeDasharray="4 4"
          />
          <text
            x={midX}
            y={H - 3}
            textAnchor="middle"
            fontSize="9"
            fill="#94A3B8"
          >
            半程中点
          </text>

          {/* 起终点标记 */}
          <text x={padX} y={H - 3} textAnchor="start" fontSize="9" fill="#94A3B8">
            起步
          </text>
          <text x={W - padX} y={H - 3} textAnchor="end" fontSize="9" fill="#94A3B8">
            终点
          </text>

          {/* 左侧配速刻度（上方快、下方慢） */}
          {showPace && (
            <>
              <text x={padX - 5} y={padY + 4} textAnchor="end" fontSize="9" fill="#0EA5E9">
                {formatPace(paceMin)}
              </text>
              <text
                x={padX - 5}
                y={bottomY}
                textAnchor="end"
                fontSize="9"
                fill="#0EA5E9"
              >
                {formatPace(paceMax)}
              </text>
            </>
          )}

          {/* 右侧心率刻度 */}
          {showHr && (
            <>
              <text
                x={W - padX + 5}
                y={padY + 4}
                textAnchor="start"
                fontSize="9"
                fill="#F43F5E"
              >
                {Math.round(hrMax)}
              </text>
              <text
                x={W - padX + 5}
                y={bottomY}
                textAnchor="start"
                fontSize="9"
                fill="#F43F5E"
              >
                {Math.round(hrMin)}
              </text>
            </>
          )}

          {showPace && paceArea && <path d={paceArea} fill="url(#paceAreaGrad)" />}
          {showHr && hrArea && <path d={hrArea} fill="url(#hrAreaGrad)" />}

          {showPace && (
            <path
              d={pacePath}
              fill="none"
              stroke="#0EA5E9"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {showHr && (
            <path
              d={hrPath}
              fill="none"
              stroke="#F43F5E"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* 交互定位线与高亮圆点 */}
          {activeCursorX !== null && (
            <line
              x1={activeCursorX}
              y1={padY}
              x2={activeCursorX}
              y2={bottomY}
              stroke="#64748B"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
          )}
          {activePacePt && (
            <circle
              cx={activePacePt.x}
              cy={activePacePt.y}
              r="4"
              fill="#0EA5E9"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
          )}
          {activeHrPt && (
            <circle
              cx={activeHrPt.x}
              cy={activeHrPt.y}
              r="4"
              fill="#F43F5E"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
          )}
        </svg>
      </div>

      {/* 图例说明 */}
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-3">
          {showPace && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-3 rounded-full bg-sky-500" />
              <span>配速（越靠上越快）</span>
            </span>
          )}
          {showHr && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-3 rounded-full bg-[#F43F5E]" />
              <span>心率 (bpm)</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

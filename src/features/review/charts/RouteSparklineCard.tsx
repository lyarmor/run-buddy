import { Navigation } from 'lucide-react';

interface RouteSparklineCardProps {
  routePoints: Array<[number, number]>;
  distanceKm: number;
}

export function RouteSparklineCard({
  routePoints,
  distanceKm,
}: RouteSparklineCardProps) {
  if (routePoints.length < 4) return null;

  const lats = routePoints.map((p) => p[0]);
  const midLatRad =
    (((Math.min(...lats) + Math.max(...lats)) / 2) * Math.PI) / 180;
  const lonScale = Math.max(0.2, Math.cos(midLatRad));

  const projected = routePoints.map(([lat, lon]) => ({
    x: lon * lonScale,
    y: lat,
  }));

  const xs = projected.map((p) => p.x);
  const ys = projected.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const spanX = maxX - minX || 1e-5;
  const spanY = maxY - minY || 1e-5;

  const W = 320;
  const H = 148;
  const pad = 18;
  const usableW = W - pad * 2;
  const usableH = H - pad * 2;
  const scale = Math.min(usableW / spanX, usableH / spanY);
  const drawnW = spanX * scale;
  const drawnH = spanY * scale;
  const offsetX = pad + (usableW - drawnW) / 2;
  const offsetY = pad + (usableH - drawnH) / 2;

  const svgPoints = projected.map((pt) => ({
    x: offsetX + (pt.x - minX) * scale,
    y: offsetY + (maxY - pt.y) * scale, // North up
  }));

  const pathD = svgPoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');

  const startPt = svgPoints[0];
  const endPt = svgPoints[svgPoints.length - 1];

  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <Navigation className="h-3.5 w-3.5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              跑步轨迹轮廓
            </h3>
            <p className="text-[11px] text-slate-400">
              纯本地离线矢量投影 · 全程 {distanceKm.toFixed(2)} km
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 text-[10px] font-medium text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            起点
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            终点
          </span>
        </div>
      </div>

      <div className="mt-2.5 overflow-hidden rounded-2xl bg-slate-950 px-2 py-1">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-36 w-full"
          role="img"
          aria-label="本次跑步离线轨迹轮廓图"
        >
          <defs>
            <linearGradient id="routeStrokeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#34D399" />
              <stop offset="55%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#818CF8" />
            </linearGradient>
          </defs>
          {/* 细腻暗网格底纹 */}
          {[0.25, 0.5, 0.75].map((r) => (
            <line
              key={`h-${r}`}
              x1={12}
              y1={H * r}
              x2={W - 12}
              y2={H * r}
              stroke="#1E293B"
              strokeWidth="1"
            />
          ))}
          {[0.25, 0.5, 0.75].map((r) => (
            <line
              key={`v-${r}`}
              x1={W * r}
              y1={12}
              x2={W * r}
              y2={H - 12}
              stroke="#1E293B"
              strokeWidth="1"
            />
          ))}
          {/* 外层光晕 */}
          <path
            d={pathD}
            fill="none"
            stroke="#38BDF8"
            strokeOpacity="0.22"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* 主轨迹线 */}
          <path
            d={pathD}
            fill="none"
            stroke="url(#routeStrokeGrad)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            cx={startPt.x}
            cy={startPt.y}
            r="4.5"
            fill="#10B981"
            stroke="#0F172A"
            strokeWidth="1.5"
          />
          <circle
            cx={endPt.x}
            cy={endPt.y}
            r="4.5"
            fill="#F43F5E"
            stroke="#0F172A"
            strokeWidth="1.5"
          />
        </svg>
      </div>
    </div>
  );
}

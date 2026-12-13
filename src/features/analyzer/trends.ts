import type {
  EfTrendPoint,
  NormalizedRunData,
  PersonalRecordBadge,
  StoredRunRecord,
  TrendSummary,
  UserSettings,
  WeeklyBucket,
} from '../../types/run';
import { formatPace, formatShortDate, safeRound } from '../../lib/format';
import { computeAerobicEf } from './advancedMetrics';
import { analyzeRun } from './engine';

function getWeekMondayStartMs(ts: number): number {
  const d = new Date(ts);
  const day = d.getDay(); // 0=Sun, 1=Mon...
  const diffToMonday = day === 0 ? 6 : day - 1;
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() - diffToMonday,
    0,
    0,
    0,
    0
  ).getTime();
}

export function computePersonalRecords(
  runs: NormalizedRunData[]
): Map<string, PersonalRecordBadge[]> {
  const map = new Map<string, PersonalRecordBadge[]>();
  const eligible = runs.filter((r) => r.distanceKm >= 1.0 && r.durationSec > 0);
  if (eligible.length < 2) {
    return map;
  }

  const pushBadge = (runId: string, badge: PersonalRecordBadge) => {
    const existing = map.get(runId) ?? [];
    existing.push(badge);
    map.set(runId, existing);
  };

  // 1. 最远距离
  let longest = eligible[0];
  for (const r of eligible) {
    if (r.distanceKm > longest.distanceKm) longest = r;
  }
  pushBadge(longest.id, {
    id: 'longest_distance',
    label: '最远距离 PR',
    detail: `${longest.distanceKm.toFixed(2)} km`,
  });

  // 2. 最快均速 (>= 3km)
  const longEnough = eligible.filter((r) => r.distanceKm >= 3.0);
  if (longEnough.length >= 2) {
    let fastest = longEnough[0];
    for (const r of longEnough) {
      if (r.avgPaceSecPerKm < fastest.avgPaceSecPerKm) fastest = r;
    }
    pushBadge(fastest.id, {
      id: 'fastest_pace',
      label: '最快均速 PR',
      detail: `${formatPace(fastest.avgPaceSecPerKm)} /km`,
    });

    // 3. 最佳有氧效率 EF (>= 3km 且有心率)
    const withEf = longEnough
      .map((r) => ({ run: r, ef: computeAerobicEf(r).aerobicEf }))
      .filter((x): x is { run: NormalizedRunData; ef: number } => x.ef !== undefined);

    if (withEf.length >= 2) {
      let bestEf = withEf[0];
      for (const item of withEf) {
        if (item.ef > bestEf.ef) bestEf = item;
      }
      pushBadge(bestEf.run.id, {
        id: 'best_ef',
        label: '最佳有氧效率',
        detail: `EF ${bestEf.ef}`,
      });
    }

    // 4. 最稳节奏 (CV% 最小且过程点数 >= 6)
    const steadyCandidates = longEnough
      .map((r) => {
        const paces = r.series.paceSecPerKm;
        if (paces.length < 6) return null;
        const avg = paces.reduce((a, b) => a + b, 0) / paces.length;
        if (avg <= 0) return null;
        const sd = Math.sqrt(
          paces.reduce((a, b) => a + (b - avg) ** 2, 0) / paces.length
        );
        return { run: r, cv: (sd / avg) * 100 };
      })
      .filter((x): x is { run: NormalizedRunData; cv: number } => x !== null);

    if (steadyCandidates.length >= 2) {
      let steadiest = steadyCandidates[0];
      for (const item of steadyCandidates) {
        if (item.cv < steadiest.cv) steadiest = item;
      }
      if (steadiest.cv <= 8) {
        pushBadge(steadiest.run.id, {
          id: 'steadiest_pace',
          label: '最稳节奏 PR',
          detail: `波动 ${steadiest.cv.toFixed(1)}%`,
        });
      }
    }
  }

  return map;
}

export function computeTrendSummary(
  runs: StoredRunRecord[],
  settings: UserSettings,
  nowMs = Date.now()
): TrendSummary {
  const currentWeekStartMs = getWeekMondayStartMs(nowMs);
  const weekMs = 7 * 86_400_000;

  const buckets: WeeklyBucket[] = [];
  for (let offset = 3; offset >= 0; offset -= 1) {
    const startMs = currentWeekStartMs - offset * weekMs;
    const label =
      offset === 0
        ? '本周'
        : offset === 1
          ? '上周'
          : `${offset}周前`;
    buckets.push({
      weekLabel: label,
      startMs,
      distanceKm: 0,
      runCount: 0,
    });
  }

  for (const run of runs) {
    const ts = new Date(run.start).getTime();
    if (Number.isNaN(ts)) continue;
    const runWeekStart = getWeekMondayStartMs(ts);
    const bucket = buckets.find((b) => b.startMs === runWeekStart);
    if (bucket) {
      bucket.distanceKm = Math.round((bucket.distanceKm + run.distanceKm) * 100) / 100;
      bucket.runCount += 1;
    }
  }

  const currentBucket = buckets[3];
  const prevBucket = buckets[2];
  const weeklyGoalKm = settings.weeklyGoalKm || 15;
  const goalProgressPct = Math.min(
    100,
    Math.round((currentBucket.distanceKm / weeklyGoalKm) * 100)
  );

  let weeklyLoadWarning: string | undefined;
  if (
    prevBucket.distanceKm >= 5 &&
    currentBucket.distanceKm > prevBucket.distanceKm * 1.3 &&
    currentBucket.distanceKm - prevBucket.distanceKm >= 3
  ) {
    const incPct = Math.round(
      ((currentBucket.distanceKm - prevBucket.distanceKm) / prevBucket.distanceKm) * 100
    );
    weeklyLoadWarning = `本周跑量已比上周增加 ${incPct}%（超过 30% 安全增幅线），注意关节恢复与跑前热身。`;
  }

  // 有氧效率 EF 演变（最近最多 8 次有效有氧记录，按时间升序）
  const sortedAsc = [...runs]
    .filter((r) => !Number.isNaN(new Date(r.start).getTime()))
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());

  const efCandidates: EfTrendPoint[] = [];
  for (const r of sortedAsc) {
    if (r.distanceKm < 2.0 || r.summary.avgHr === undefined) continue;
    const { aerobicEf } = computeAerobicEf(r);
    if (aerobicEf !== undefined) {
      efCandidates.push({
        runId: r.id,
        dateLabel: formatShortDate(r.start),
        ef: aerobicEf,
        avgHr: r.summary.avgHr,
        avgPaceSec: r.avgPaceSecPerKm,
      });
    }
  }
  const efTrend = efCandidates.slice(-8);

  let efDeltaPct: number | undefined;
  if (efTrend.length >= 4) {
    const mid = Math.floor(efTrend.length / 2);
    const earlyAvg =
      efTrend.slice(0, mid).reduce((s, p) => s + p.ef, 0) / mid;
    const recentAvg =
      efTrend.slice(mid).reduce((s, p) => s + p.ef, 0) /
      (efTrend.length - mid);
    if (earlyAvg > 0) {
      efDeltaPct = safeRound(((recentAvg - earlyAvg) / earlyAvg) * 100, 1);
    }
  }

  // 80/20 强度极化分布（聚合最近有心率数据的记录）
  const hrRuns = sortedAsc.filter((r) => r.series.hr.length > 0).slice(-10);
  let lowIntensityPct: number | undefined;
  let highIntensityPct: number | undefined;
  if (hrRuns.length > 0) {
    let lowSum = 0;
    let highSum = 0;
    for (const r of hrRuns) {
      const analysis = r.analysisSnapshot ?? analyzeRun(r, settings);
      lowSum +=
        analysis.hrZones[0].percent +
        analysis.hrZones[1].percent +
        analysis.hrZones[2].percent;
      highSum += analysis.hrZones[3].percent + analysis.hrZones[4].percent;
    }
    lowIntensityPct = Math.round(lowSum / hrRuns.length);
    highIntensityPct = Math.max(0, 100 - lowIntensityPct);
    if (highSum === 0 && lowIntensityPct === 100) {
      highIntensityPct = 0;
    }
  }

  const totalDistanceKm =
    Math.round(runs.reduce((acc, r) => acc + r.distanceKm, 0) * 100) / 100;

  return {
    currentWeekKm: currentBucket.distanceKm,
    currentWeekRuns: currentBucket.runCount,
    previousWeekKm: prevBucket.distanceKm,
    weeklyGoalKm,
    goalProgressPct,
    weeklyLoadWarning,
    weeklyBuckets: buckets,
    efTrend,
    efDeltaPct,
    lowIntensityPct,
    highIntensityPct,
    totalRuns: runs.length,
    totalDistanceKm,
  };
}

import type {
  DiagnosisItem,
  HrDriftMetrics,
  HrProfile,
  HrZoneStat,
  NormalizedRunData,
  PaceMetrics,
  RunAnalysis,
  VirtualSplit,
  WorkoutType,
} from '../../types/run';
import { safeRound } from '../../lib/format';

export const WORKOUT_TYPE_LABELS: Record<WorkoutType, string> = {
  easy: '轻松有氧跑',
  tempo: '稳态节奏跑',
  interval: '变速 / 间歇跑',
  long: '长距离耐力跑',
  recovery: '恢复排酸跑',
  short: '短程测试跑',
};

export function classifyWorkoutType(
  run: NormalizedRunData,
  hrZones: HrZoneStat[],
  paceMetrics: PaceMetrics
): WorkoutType {
  if (run.workoutTypeOverride) {
    return run.workoutTypeOverride;
  }

  if (run.distanceKm < 1.0 || run.durationSec < 300) {
    return 'short';
  }

  const hasHr = run.series.hr.length > 0;
  const lowIntensityPct = hasHr ? hrZones[0].percent + hrZones[1].percent : 0;
  const highIntensityPct = hasHr ? hrZones[3].percent + hrZones[4].percent : 0;

  if (
    paceMetrics.cvPercent !== undefined &&
    paceMetrics.cvPercent > 13 &&
    (!hasHr || highIntensityPct >= 25)
  ) {
    return 'interval';
  }

  if (run.distanceKm >= 10 || run.durationSec >= 3600) {
    return 'long';
  }

  if (hasHr && highIntensityPct >= 45 && paceMetrics.pattern !== 'fade') {
    return 'tempo';
  }

  if (run.distanceKm < 4.5 && hasHr && lowIntensityPct >= 70) {
    return 'recovery';
  }

  return 'easy';
}

export function computeAerobicEf(run: NormalizedRunData): {
  aerobicEf?: number;
  equivPace150Sec?: number;
} {
  const avgHr = run.summary.avgHr;
  if (
    avgHr === undefined ||
    !Number.isFinite(avgHr) ||
    avgHr < 90 ||
    run.distanceKm <= 0 ||
    run.durationSec <= 0
  ) {
    return {};
  }

  const speedMPerMin = (run.distanceKm * 1000) / (run.durationSec / 60);
  const aerobicEf = safeRound(speedMPerMin / avgHr, 2);

  let equivPace150Sec: number | undefined;
  if (avgHr >= 110 && run.avgPaceSecPerKm > 0) {
    const raw = Math.round((run.avgPaceSecPerKm * avgHr) / 150);
    if (raw >= 150 && raw <= 1200) {
      equivPace150Sec = raw;
    }
  }

  return { aerobicEf, equivPace150Sec };
}

export function computeTrimpAndRecovery(
  run: NormalizedRunData,
  hrProfile: HrProfile
): {
  trimp: number;
  loadLevel: RunAnalysis['loadLevel'];
  recoveryHours: number;
} {
  const durMin = Math.max(1, run.durationSec / 60);
  const avgHr = run.summary.avgHr;

  let trimp: number;
  if (avgHr !== undefined && Number.isFinite(avgHr) && avgHr > 60) {
    const rhr = hrProfile.restingHr ?? 60;
    const span = Math.max(40, hrProfile.maxHr - rhr);
    const hrr = Math.max(0.2, Math.min(1.0, (avgHr - rhr) / span));
    trimp = Math.round(durMin * hrr * 0.64 * Math.exp(1.92 * hrr));
  } else {
    trimp = Math.round(durMin * 1.15);
  }

  if (trimp < 45) {
    return { trimp, loadLevel: 'light', recoveryHours: 12 };
  }
  if (trimp < 90) {
    return { trimp, loadLevel: 'moderate', recoveryHours: 24 };
  }
  if (trimp < 150) {
    return { trimp, loadLevel: 'high', recoveryHours: 36 };
  }
  return { trimp, loadLevel: 'intense', recoveryHours: 48 };
}

export function computeExecutionScore(
  run: NormalizedRunData,
  paceMetrics: PaceMetrics,
  hrZones: HrZoneStat[],
  hrDrift: HrDriftMetrics,
  issues: DiagnosisItem[],
  workoutType: WorkoutType
): number {
  let score = 86;

  if (paceMetrics.pattern === 'negative_split') score += 7;
  else if (paceMetrics.pattern === 'steady') score += 5;
  else if (paceMetrics.pattern === 'fade') score -= 12;
  else if (paceMetrics.pattern === 'erratic' && workoutType !== 'interval') score -= 7;

  if (run.series.hr.length > 0) {
    const z2z3 = hrZones[1].percent + hrZones[2].percent;
    const z4z5 = hrZones[3].percent + hrZones[4].percent;
    if (z2z3 >= 65 && z4z5 < 25) score += 4;
    if (
      workoutType !== 'interval' &&
      workoutType !== 'tempo' &&
      z4z5 >= 45
    ) {
      score -= 10;
    }
    if (hrDrift.hasCardiacDrift) score -= 6;
  }

  if (run.summary.avgCadence !== undefined) {
    if (run.summary.avgCadence >= 170 && run.summary.avgCadence <= 192) score += 3;
    else if (run.summary.avgCadence < 165) score -= 5;
  }

  if (issues.length === 0 && run.distanceKm >= 1.0) {
    score += 2;
  }

  return Math.max(45, Math.min(99, Math.round(score)));
}

function sliceMean(values: number[], startRatio: number, endRatio: number): number | undefined {
  if (values.length === 0) return undefined;
  const startIdx = Math.max(0, Math.floor(startRatio * values.length));
  const endIdx = Math.min(values.length, Math.max(startIdx + 1, Math.ceil(endRatio * values.length)));
  const slice = values.slice(startIdx, endIdx);
  if (slice.length === 0) return undefined;
  return slice.reduce((acc, v) => acc + v, 0) / slice.length;
}

export function computeVirtualSplits(run: NormalizedRunData): VirtualSplit[] {
  const paces = run.series.paceSecPerKm;
  if (run.distanceKm < 1.0 || paces.length < 2) {
    return [];
  }

  const unitKm = run.distanceKm > 12 ? 2 : 1;
  const fullChunks = Math.floor(run.distanceKm / unitKm);
  const remainderKm = Math.round((run.distanceKm - fullChunks * unitKm) * 100) / 100;

  const segments: Array<{ startKm: number; endKm: number; distKm: number; isPartial: boolean }> = [];
  for (let i = 0; i < fullChunks; i += 1) {
    const startKm = i * unitKm;
    const endKm = (i + 1) * unitKm;
    segments.push({ startKm, endKm, distKm: unitKm, isPartial: false });
  }
  if (remainderKm >= 0.25) {
    segments.push({
      startKm: fullChunks * unitKm,
      endKm: run.distanceKm,
      distKm: remainderKm,
      isPartial: true,
    });
  }

  if (segments.length === 0) {
    return [];
  }

  const totalCoveredKm = segments.reduce((sum, s) => sum + s.distKm, 0);
  const rawPaces = segments.map((seg) => {
    const meanPace = sliceMean(
      paces,
      seg.startKm / run.distanceKm,
      seg.endKm / run.distanceKm
    );
    return meanPace ?? run.avgPaceSecPerKm;
  });

  // Normalize paces so weighted split duration matches actual total duration
  const rawWeightedSec = segments.reduce(
    (sum, seg, idx) => sum + rawPaces[idx] * seg.distKm,
    0
  );
  const targetSec = run.avgPaceSecPerKm * totalCoveredKm;
  const scale = rawWeightedSec > 0 ? targetSec / rawWeightedSec : 1;

  const splits: VirtualSplit[] = segments.map((seg, idx) => {
    const paceSecPerKm = Math.max(
      120,
      Math.min(1200, Math.round(rawPaces[idx] * scale))
    );
    const hrAvg =
      run.series.hr.length >= 2
        ? sliceMean(
            run.series.hr,
            seg.startKm / run.distanceKm,
            seg.endKm / run.distanceKm
          )
        : undefined;

    const label =
      unitKm === 1
        ? seg.isPartial
          ? `末 ${seg.distKm.toFixed(2)} km`
          : `第 ${idx + 1} km`
        : seg.isPartial
          ? `末 ${seg.distKm.toFixed(2)} km`
          : `${seg.startKm + 1}-${seg.endKm} km`;

    return {
      index: idx + 1,
      label,
      distanceKm: seg.distKm,
      paceSecPerKm,
      avgHr: hrAvg !== undefined ? Math.round(hrAvg) : undefined,
      deltaSec: Math.round(paceSecPerKm - run.avgPaceSecPerKm),
    };
  });

  const comparable = splits.filter((s) => s.distanceKm >= unitKm * 0.9);
  if (comparable.length >= 2) {
    let fastest = comparable[0];
    let slowest = comparable[0];
    for (const s of comparable) {
      if (s.paceSecPerKm < fastest.paceSecPerKm) fastest = s;
      if (s.paceSecPerKm > slowest.paceSecPerKm) slowest = s;
    }
    if (fastest.index !== slowest.index) {
      fastest.isFastest = true;
      slowest.isSlowest = true;
    }
  }

  return splits;
}

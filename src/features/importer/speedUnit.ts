import type { SpeedUnitDetected } from '../../types/run';

const MIN_VALID_PACE_SEC = 120; // 2'00"/km
const MAX_VALID_PACE_SEC = 1200; // 20'00"/km

export function computeMedian(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function convertByUnit(value: number, unit: SpeedUnitDetected): number {
  switch (unit) {
    case 'm/s':
      return 1000 / value;
    case 'km/h':
      return 3600 / value;
    case 'min/km':
      return value * 60;
    case 'sec/km':
      return value;
    default:
      return NaN;
  }
}

export type SpeedSeriesHint = 'speed' | 'pace';

export function detectSpeedUnit(
  rawSpeeds: number[],
  avgPaceSecPerKm?: number,
  hint?: SpeedSeriesHint
): SpeedUnitDetected {
  const valid = rawSpeeds.filter((v) => Number.isFinite(v) && v > 0);
  const median = computeMedian(valid);
  if (median === undefined) {
    return 'unknown';
  }

  const hasValidAvgPace =
    avgPaceSecPerKm !== undefined &&
    Number.isFinite(avgPaceSecPerKm) &&
    avgPaceSecPerKm >= 150 &&
    avgPaceSecPerKm <= MAX_VALID_PACE_SEC;

  if (hasValidAvgPace) {
    const candidates: SpeedUnitDetected[] =
      median >= 120
        ? ['sec/km']
        : hint === 'pace'
          ? ['min/km', 'm/s', 'km/h']
          : ['m/s', 'km/h', 'min/km'];

    let bestUnit: SpeedUnitDetected = 'unknown';
    let bestErr = Infinity;

    const searchCandidates = (list: SpeedUnitDetected[]) => {
      for (const unit of list) {
        const convertedMedian = convertByUnit(median, unit);
        if (
          !Number.isFinite(convertedMedian) ||
          convertedMedian < MIN_VALID_PACE_SEC ||
          convertedMedian > MAX_VALID_PACE_SEC
        ) {
          continue;
        }
        const relErr = Math.abs(convertedMedian - avgPaceSecPerKm) / avgPaceSecPerKm;
        if (relErr < bestErr - 1e-6) {
          bestErr = relErr;
          bestUnit = unit;
        }
      }
    };

    if (hint === 'pace' && median < 120) {
      searchCandidates(['min/km']);
      if (bestUnit !== 'unknown' && bestErr <= 0.45) {
        return bestUnit;
      }
      bestUnit = 'unknown';
      bestErr = Infinity;
    }

    searchCandidates(candidates);

    if (bestUnit !== 'unknown' && bestErr <= 0.65) {
      return bestUnit;
    }
  }

  if (median >= 120 && median <= 1500) {
    return 'sec/km';
  }
  if (hint === 'pace' && median >= 2.0 && median <= 20.0) {
    return 'min/km';
  }
  if (median > 7.0 && median <= 30) {
    return 'km/h';
  }
  if (median >= 0.8 && median <= 7.0) {
    return 'm/s';
  }
  return 'unknown';
}

export function convertSpeedSeriesToPace(
  rawSpeeds: number[],
  avgPaceSecPerKm?: number,
  hint?: SpeedSeriesHint
): { paces: number[]; unit: SpeedUnitDetected } {
  const valid = rawSpeeds.filter((v) => Number.isFinite(v) && v > 0);
  if (valid.length === 0) {
    return { paces: [], unit: 'unknown' };
  }

  const unit = detectSpeedUnit(valid, avgPaceSecPerKm, hint);
  if (unit === 'unknown') {
    return { paces: [], unit: 'unknown' };
  }

  const converted = valid
    .map((v) => convertByUnit(v, unit))
    .filter(
      (p) => Number.isFinite(p) && p >= MIN_VALID_PACE_SEC && p <= MAX_VALID_PACE_SEC
    );

  if (converted.length < 5) {
    return {
      paces: converted.map((p) => Math.round(p * 10) / 10),
      unit,
    };
  }

  const med = computeMedian(converted)!;
  const cleaned = converted.filter((p) => p <= med * 2.5 && p >= med * 0.35);

  return {
    paces: cleaned.map((p) => Math.round(p * 10) / 10),
    unit,
  };
}

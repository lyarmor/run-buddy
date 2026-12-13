import type {
  NormalizedRunData,
  RawShortcutPayload,
  RunSource,
  WorkoutType,
} from '../../types/run';
import { safeRound } from '../../lib/format';
import { ImportError, decodeBase64Url } from './base64url';
import { generateRunFingerprint } from './fingerprint';
import { isXmlWorkoutInput, parseGpxOrTcxToPayload } from './gpxTcxParser';
import { parseNumericField, parseSequence } from './parseSequence';
import {
  computeMedian,
  convertSpeedSeriesToPace,
  type SpeedSeriesHint,
} from './speedUnit';

const VALID_WORKOUT_TYPES: ReadonlySet<WorkoutType> = new Set([
  'easy',
  'tempo',
  'interval',
  'long',
  'recovery',
  'short',
]);

function sanitizeRoutePoints(raw: unknown): Array<[number, number]> | undefined {
  if (!Array.isArray(raw)) return undefined;
  const pts: Array<[number, number]> = [];
  for (const p of raw) {
    if (
      Array.isArray(p) &&
      p.length >= 2 &&
      typeof p[0] === 'number' &&
      typeof p[1] === 'number' &&
      Number.isFinite(p[0]) &&
      Number.isFinite(p[1]) &&
      p[0] >= -90 &&
      p[0] <= 90 &&
      p[1] >= -180 &&
      p[1] <= 180
    ) {
      pts.push([Math.round(p[0] * 1e6) / 1e6, Math.round(p[1] * 1e6) / 1e6]);
    }
  }
  return pts.length >= 2 ? pts.slice(0, 180) : undefined;
}

export function parseRawImportInput(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new ImportError('EMPTY_INPUT', '未检测到导入数据，请先粘贴 JSON、GPX/TCX 或导入链接。');
  }
  if (trimmed.startsWith('{')) {
    return trimmed;
  }
  if (isXmlWorkoutInput(trimmed)) {
    return JSON.stringify(parseGpxOrTcxToPayload(trimmed));
  }

  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('?d=') || trimmed.includes('#/import')) {
    const queryIdx = trimmed.indexOf('?');
    if (queryIdx >= 0) {
      const params = new URLSearchParams(trimmed.slice(queryIdx + 1));
      const dToken = params.get('d');
      if (dToken && dToken.trim()) {
        return decodeBase64Url(dToken.trim());
      }
    }
  }

  return decodeBase64Url(trimmed);
}

function filterByRange(values: number[], min: number, max: number): number[] {
  return values.filter((v) => Number.isFinite(v) && v >= min && v <= max);
}

function meanOf(values: number[], decimals = 0): number | undefined {
  if (values.length === 0) return undefined;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return safeRound(sum / values.length, decimals);
}

function normalizeStartTimestamp(rawStart: unknown): string {
  if (typeof rawStart !== 'string' || !rawStart.trim()) {
    throw new ImportError(
      'MISSING_REQUIRED_FIELDS',
      '缺少必填字段「开始时间 (start)」，请检查快捷指令 JSON 模板。'
    );
  }
  const trimmed = rawStart.trim();
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new ImportError(
      'INVALID_VALUES',
      `开始时间格式无法识别（${trimmed}），请使用 ISO 8601 时间格式。`
    );
  }
  return trimmed;
}

export function normalizeRunPayload(
  rawInput: RawShortcutPayload | string,
  source: RunSource
): NormalizedRunData {
  let payload: RawShortcutPayload;

  if (typeof rawInput === 'string') {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      throw new ImportError('EMPTY_INPUT', '导入内容为空，请粘贴跑步 JSON 数据后再试。');
    }
    try {
      const parsed = JSON.parse(trimmed);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new ImportError('INVALID_JSON', '跑步数据必须是 JSON 对象格式（以 { 开头）。');
      }
      payload = parsed as RawShortcutPayload;
    } catch (err) {
      if (err instanceof ImportError) throw err;
      if (trimmed.startsWith('{') && !trimmed.endsWith('}')) {
        throw new ImportError(
          'TRUNCATED_JSON',
          'JSON 数据似乎被截断了（缺少结尾大括号），请改用剪贴板完整导入。'
        );
      }
      throw new ImportError('INVALID_JSON', 'JSON 格式解析失败，请检查是否有多余文字或缺少引号。');
    }
  } else if (rawInput && typeof rawInput === 'object') {
    payload = rawInput;
  } else {
    throw new ImportError('INVALID_JSON', '无效的跑步数据输入。');
  }

  const start = normalizeStartTimestamp(payload.start ?? payload.startDate);
  const rawEnd = payload.end ?? payload.endDate;
  const end =
    typeof rawEnd === 'string' && rawEnd.trim() && !Number.isNaN(new Date(rawEnd.trim()).getTime())
      ? rawEnd.trim()
      : undefined;

  const durationSec = parseNumericField(payload.durationSec ?? payload.duration);
  const distanceKm = parseNumericField(payload.distanceKm ?? payload.distance);

  if (
    durationSec === undefined ||
    !Number.isFinite(durationSec) ||
    durationSec <= 0 ||
    distanceKm === undefined ||
    !Number.isFinite(distanceKm) ||
    distanceKm <= 0
  ) {
    throw new ImportError(
      'MISSING_REQUIRED_FIELDS',
      '缺少有效的跑步时长 (durationSec) 或距离 (distanceKm)，请确认数值大于 0。'
    );
  }

  if (distanceKm > 300 || durationSec > 172800) {
    throw new ImportError(
      'INVALID_VALUES',
      '距离或时长数值超出常规单次跑步范围，请检查单位是否为公里与秒。'
    );
  }

  const kcalRaw = parseNumericField(payload.kcal ?? payload.calories);
  const kcal =
    kcalRaw !== undefined && kcalRaw > 0 && kcalRaw < 15000
      ? Math.round(kcalRaw)
      : undefined;

  const avgPaceSecPerKm = Math.round((durationSec / distanceKm) * 10) / 10;

  // 1. HR (40 - 230 bpm)
  const hr = filterByRange(parseSequence(payload.hr), 40, 230).map((v) => Math.round(v));

  // 2. Speed / Pace -> sec/km
  const hasExplicitSpeed = payload.speed !== undefined && payload.speed !== null;
  const speedHint: SpeedSeriesHint = hasExplicitSpeed ? 'speed' : 'pace';
  const rawSpeedSeq = parseSequence(payload.speed ?? payload.pace);
  const { paces: paceSecPerKm, unit: detectedSpeedUnit } = convertSpeedSeriesToPace(
    rawSpeedSeq,
    avgPaceSecPerKm,
    speedHint
  );

  // 3. Cadence (80 - 240 spm)
  const cadence = filterByRange(parseSequence(payload.cadence), 80, 240).map((v) =>
    Math.round(v)
  );

  // 4. Stride length (m, auto convert cm -> m if median > 20)
  let rawStride = parseSequence(payload.stride);
  const strideMedian = computeMedian(rawStride);
  if (strideMedian !== undefined && strideMedian > 20) {
    rawStride = rawStride.map((v) => v / 100);
  }
  const strideM = filterByRange(rawStride, 0.3, 2.5).map((v) => Math.round(v * 100) / 100);

  // 5. Ground contact time (ms, auto convert s -> ms if median < 1)
  let rawGct = parseSequence(payload.gct);
  const gctMedian = computeMedian(rawGct);
  if (gctMedian !== undefined && gctMedian < 1) {
    rawGct = rawGct.map((v) => v * 1000);
  }
  const gctMs = filterByRange(rawGct, 100, 500).map((v) => Math.round(v));

  // 6. Vertical oscillation (cm, auto convert m -> cm if median < 0.5)
  let rawVo = parseSequence(payload.vo);
  const voMedian = computeMedian(rawVo);
  if (voMedian !== undefined && voMedian < 0.5) {
    rawVo = rawVo.map((v) => v * 100);
  }
  const voCm = filterByRange(rawVo, 2, 25).map((v) => Math.round(v * 10) / 10);

  // 7. Running power (50 - 800 W)
  const powerW = filterByRange(parseSequence(payload.power), 50, 800).map((v) =>
    Math.round(v)
  );

  const summary = {
    avgHr: meanOf(hr, 0),
    maxHr: hr.length > 0 ? Math.max(...hr) : undefined,
    minHr: hr.length > 0 ? Math.min(...hr) : undefined,
    avgCadence: meanOf(cadence, 0),
    avgStrideM: meanOf(strideM, 2),
    avgGctMs: meanOf(gctMs, 0),
    avgVoCm: meanOf(voCm, 1),
    avgPowerW: meanOf(powerW, 0),
  };

  const versionNum = parseNumericField(payload.v);
  const routePoints = sanitizeRoutePoints(payload.routePoints);
  const rpe =
    typeof payload.rpe === 'number' &&
    Number.isFinite(payload.rpe) &&
    payload.rpe >= 1 &&
    payload.rpe <= 10
      ? Math.round(payload.rpe)
      : undefined;
  const note =
    typeof payload.note === 'string' && payload.note.trim()
      ? payload.note.trim().slice(0, 300)
      : undefined;
  const workoutTypeOverride =
    payload.workoutTypeOverride && VALID_WORKOUT_TYPES.has(payload.workoutTypeOverride)
      ? payload.workoutTypeOverride
      : undefined;

  return {
    id: generateRunFingerprint(start, distanceKm, durationSec),
    schemaVersion: versionNum && versionNum > 0 ? Math.round(versionNum) : 1,
    source,
    importedAt: new Date().toISOString(),
    start,
    end,
    durationSec: Math.round(durationSec),
    distanceKm: Math.round(distanceKm * 100) / 100,
    kcal,
    avgPaceSecPerKm,
    series: {
      hr,
      paceSecPerKm,
      cadence,
      strideM,
      gctMs,
      voCm,
      powerW,
    },
    detectedSpeedUnit: rawSpeedSeq.length > 0 ? detectedSpeedUnit : undefined,
    summary,
    sampleLabel: payload.sampleLabel,
    routePoints,
    rpe,
    note,
    workoutTypeOverride,
  };
}

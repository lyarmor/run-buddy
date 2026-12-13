import type {
  RunSource,
  StoredRunRecord,
  UserSettings,
  WorkoutType,
} from '../../types/run';

export interface RunBuddyBackupPayload {
  app: 'run-buddy';
  backupVersion: 1;
  exportedAt: string;
  settings: Omit<UserSettings, 'geminiApiKey'>;
  runs: StoredRunRecord[];
}

const VALID_SOURCES: ReadonlySet<RunSource> = new Set([
  'bark',
  'clipboard',
  'manual',
  'sample',
  'file',
]);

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
  const points: Array<[number, number]> = [];
  for (const pt of raw) {
    if (
      Array.isArray(pt) &&
      pt.length >= 2 &&
      typeof pt[0] === 'number' &&
      typeof pt[1] === 'number' &&
      Number.isFinite(pt[0]) &&
      Number.isFinite(pt[1]) &&
      pt[0] >= -90 &&
      pt[0] <= 90 &&
      pt[1] >= -180 &&
      pt[1] <= 180
    ) {
      points.push([Math.round(pt[0] * 1e6) / 1e6, Math.round(pt[1] * 1e6) / 1e6]);
    }
  }
  return points.length >= 2 ? points.slice(0, 180) : undefined;
}

function sanitizeNumberArray(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0);
}

function normalizeRestoredRun(raw: unknown): StoredRunRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Partial<StoredRunRecord>;

  if (
    typeof item.id !== 'string' ||
    !item.id.trim() ||
    typeof item.start !== 'string' ||
    !item.start.trim() ||
    typeof item.durationSec !== 'number' ||
    !Number.isFinite(item.durationSec) ||
    item.durationSec <= 0 ||
    typeof item.distanceKm !== 'number' ||
    !Number.isFinite(item.distanceKm) ||
    item.distanceKm <= 0
  ) {
    return null;
  }

  const rawSeries =
    item.series && typeof item.series === 'object'
      ? (item.series as Partial<StoredRunRecord['series']>)
      : {};

  const hr = sanitizeNumberArray(rawSeries.hr);
  const paceSecPerKm = sanitizeNumberArray(rawSeries.paceSecPerKm);
  const cadence = sanitizeNumberArray(rawSeries.cadence);
  const strideM = sanitizeNumberArray(rawSeries.strideM);
  const gctMs = sanitizeNumberArray(rawSeries.gctMs);
  const voCm = sanitizeNumberArray(rawSeries.voCm);
  const powerW = sanitizeNumberArray(rawSeries.powerW);

  const rawSummary =
    item.summary && typeof item.summary === 'object' ? item.summary : {};

  const source: RunSource =
    item.source && VALID_SOURCES.has(item.source) ? item.source : 'manual';

  const avgPaceSecPerKm =
    typeof item.avgPaceSecPerKm === 'number' &&
    Number.isFinite(item.avgPaceSecPerKm) &&
    item.avgPaceSecPerKm > 0
      ? item.avgPaceSecPerKm
      : Math.round((item.durationSec / item.distanceKm) * 10) / 10;

  const routePoints = sanitizeRoutePoints(item.routePoints);
  const rpe =
    typeof item.rpe === 'number' &&
    Number.isFinite(item.rpe) &&
    item.rpe >= 1 &&
    item.rpe <= 10
      ? Math.round(item.rpe)
      : undefined;
  const note =
    typeof item.note === 'string' && item.note.trim()
      ? item.note.trim().slice(0, 300)
      : undefined;
  const workoutTypeOverride =
    item.workoutTypeOverride && VALID_WORKOUT_TYPES.has(item.workoutTypeOverride)
      ? item.workoutTypeOverride
      : undefined;

  return {
    ...item,
    id: item.id.trim(),
    schemaVersion:
      typeof item.schemaVersion === 'number' && Number.isFinite(item.schemaVersion)
        ? item.schemaVersion
        : 1,
    source,
    importedAt:
      typeof item.importedAt === 'string' && item.importedAt.trim()
        ? item.importedAt
        : new Date().toISOString(),
    start: item.start.trim(),
    durationSec: Math.round(item.durationSec),
    distanceKm: Math.round(item.distanceKm * 100) / 100,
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
    summary: { ...rawSummary },
    routePoints,
    rpe,
    note,
    workoutTypeOverride,
  };
}

export function exportBackupJson(
  runs: StoredRunRecord[],
  settings: UserSettings
): string {
  const { geminiApiKey: _omittedKey, ...safeSettings } = settings;
  const payload: RunBuddyBackupPayload = {
    app: 'run-buddy',
    backupVersion: 1,
    exportedAt: new Date().toISOString(),
    settings: safeSettings,
    runs,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJson(rawText: string): {
  runs: StoredRunRecord[];
  settings?: Partial<UserSettings>;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('备份文件不是有效的 JSON 格式');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('备份文件内容结构无效');
  }

  const obj = parsed as Partial<RunBuddyBackupPayload>;
  if (obj.app !== 'run-buddy' || !Array.isArray(obj.runs)) {
    throw new Error('未识别为 RunBuddy 备份文件');
  }

  const validRuns = obj.runs
    .map(normalizeRestoredRun)
    .filter((item): item is StoredRunRecord => item !== null);

  return {
    runs: validRuns,
    settings: obj.settings,
  };
}

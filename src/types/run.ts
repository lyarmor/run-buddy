export type SpeedUnitDetected = 'm/s' | 'km/h' | 'min/km' | 'sec/km' | 'unknown';

export type RunSource = 'bark' | 'clipboard' | 'manual' | 'sample' | 'file';

export type ThemeMode = 'system' | 'light' | 'dark';

export type WorkoutType =
  | 'easy'
  | 'tempo'
  | 'interval'
  | 'long'
  | 'recovery'
  | 'short';

export type PromptScenario = 'review' | 'injury_form' | 'weekly_plan';

export type WarmupDurationPreset = 'quick' | 'standard' | 'deep';

export type RawSeriesValue = number[] | string[] | string | number | null | undefined;

export interface RawShortcutPayload {
  v?: number | string;
  start?: string;
  startDate?: string;
  end?: string;
  endDate?: string;
  durationSec?: number | string;
  duration?: number | string;
  distanceKm?: number | string;
  distance?: number | string;
  kcal?: number | string;
  calories?: number | string;
  hr?: RawSeriesValue;
  speed?: RawSeriesValue;
  pace?: RawSeriesValue;
  cadence?: RawSeriesValue;
  stride?: RawSeriesValue;
  gct?: RawSeriesValue;
  vo?: RawSeriesValue;
  power?: RawSeriesValue;
  sampleLabel?: string;
  routePoints?: Array<[number, number]>;
  rpe?: number;
  note?: string;
  workoutTypeOverride?: WorkoutType;
}

export interface RunSeries {
  hr: number[];
  paceSecPerKm: number[];
  cadence: number[];
  strideM: number[];
  gctMs: number[];
  voCm: number[];
  powerW: number[];
}

export interface RunSummaryStats {
  avgHr?: number;
  maxHr?: number;
  minHr?: number;
  avgCadence?: number;
  avgStrideM?: number;
  avgGctMs?: number;
  avgVoCm?: number;
  avgPowerW?: number;
}

export interface AiReviewCache {
  content: string;
  model: string;
  generatedAt: string;
}

export interface NormalizedRunData {
  id: string;
  schemaVersion: number;
  source: RunSource;
  importedAt: string;
  start: string;
  end?: string;
  durationSec: number;
  distanceKm: number;
  kcal?: number;
  avgPaceSecPerKm: number;
  series: RunSeries;
  detectedSpeedUnit?: SpeedUnitDetected;
  summary: RunSummaryStats;
  aiReview?: AiReviewCache;
  sampleLabel?: string;
  routePoints?: Array<[number, number]>;
  rpe?: number;
  note?: string;
  workoutTypeOverride?: WorkoutType;
}

export interface UserSettings {
  age?: number;
  restingHr?: number;
  geminiApiKey?: string;
  geminiModel: string;
  barkBaseUrl?: string;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  theme: ThemeMode;
  voiceEnabled: boolean;
  weeklyGoalKm: number;
  metronomeBpm: number;
}

export type HrZoneId = 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5';

export interface HrZoneStat {
  zone: HrZoneId;
  label: string;
  description: string;
  minBpm: number;
  maxBpm: number;
  secondsOrCount: number;
  percent: number;
  color: string;
}

export interface HrProfile {
  ageUsed: number;
  isDefaultAge: boolean;
  maxHr: number;
  restingHr?: number;
  method: 'karvonen' | 'tanaka';
  zones: Array<{
    zone: HrZoneId;
    label: string;
    description: string;
    minBpm: number;
    maxBpm: number;
    color: string;
  }>;
}

export interface PaceMetrics {
  avgPaceSecPerKm: number;
  opening15PaceSecPerKm?: number;
  firstHalfPaceSecPerKm?: number;
  secondHalfPaceSecPerKm?: number;
  fadePercent?: number;
  stdDevSec?: number;
  cvPercent?: number;
  pattern: 'steady' | 'negative_split' | 'fade' | 'erratic' | 'insufficient';
}

export interface HrDriftMetrics {
  firstHalfAvgHr?: number;
  secondHalfAvgHr?: number;
  driftPercent?: number;
  hasCardiacDrift: boolean;
}

export type DiagnosisSeverity = 'high' | 'medium' | 'info';

export interface DiagnosisItem {
  id: string;
  title: string;
  detail: string;
  category: 'pace' | 'hr' | 'form' | 'general';
  severity: DiagnosisSeverity;
}

export interface NextRunTip {
  id: string;
  title: string;
  target: string;
}

export type OverallTone = 'great' | 'good' | 'caution';

export interface VirtualSplit {
  index: number;
  label: string;
  distanceKm: number;
  paceSecPerKm: number;
  avgHr?: number;
  deltaSec: number;
  isFastest?: boolean;
  isSlowest?: boolean;
}

export interface PersonalRecordBadge {
  id: 'longest_distance' | 'fastest_pace' | 'best_ef' | 'steadiest_pace';
  label: string;
  detail: string;
}

export interface WeeklyBucket {
  weekLabel: string;
  startMs: number;
  distanceKm: number;
  runCount: number;
}

export interface EfTrendPoint {
  runId: string;
  dateLabel: string;
  ef: number;
  avgHr: number;
  avgPaceSec: number;
}

export interface TrendSummary {
  currentWeekKm: number;
  currentWeekRuns: number;
  previousWeekKm: number;
  weeklyGoalKm: number;
  goalProgressPct: number;
  weeklyLoadWarning?: string;
  weeklyBuckets: WeeklyBucket[];
  efTrend: EfTrendPoint[];
  efDeltaPct?: number;
  lowIntensityPct?: number;
  highIntensityPct?: number;
  totalRuns: number;
  totalDistanceKm: number;
}

export interface RunAnalysis {
  headline: string;
  overallTone: OverallTone;
  isDegraded: boolean;
  degradedReasons: string[];
  hrProfile: HrProfile;
  hrZones: HrZoneStat[];
  paceMetrics: PaceMetrics;
  hrDrift: HrDriftMetrics;
  issues: DiagnosisItem[];
  highlights: DiagnosisItem[];
  nextRunTips: NextRunTip[];
  analyzedAt: string;
  workoutType: WorkoutType;
  workoutTypeLabel: string;
  executionScore: number;
  aerobicEf?: number;
  equivPace150Sec?: number;
  trimp: number;
  loadLevel: 'light' | 'moderate' | 'high' | 'intense';
  recoveryHours: number;
  splits: VirtualSplit[];
}

export type StoredRunRecord = NormalizedRunData & {
  analysisSnapshot?: RunAnalysis;
};

import type { ThemeMode, UserSettings } from '../../types/run';

const SETTINGS_STORAGE_KEY = 'runbuddy:settings:v1';
const WARMUP_STATS_KEY = 'runbuddy:warmup-stats:v1';

export const AGE_MIN = 10;
export const AGE_MAX = 100;
export const RESTING_HR_MIN = 35;
export const RESTING_HR_MAX = 110;
export const WEEKLY_GOAL_MIN = 3;
export const WEEKLY_GOAL_MAX = 200;
export const METRONOME_BPM_MIN = 150;
export const METRONOME_BPM_MAX = 200;

export const AVAILABLE_GEMINI_MODELS = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash（推荐·免费额度充裕）' },
  { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash（轻量快速）' },
] as const;

export const DEFAULT_SETTINGS: UserSettings = {
  age: undefined,
  restingHr: undefined,
  geminiApiKey: undefined,
  geminiModel: 'gemini-2.5-flash',
  barkBaseUrl: undefined,
  soundEnabled: true,
  hapticsEnabled: true,
  theme: 'system',
  voiceEnabled: true,
  weeklyGoalKm: 15,
  metronomeBpm: 176,
};

const VALID_THEMES: ReadonlySet<ThemeMode> = new Set(['system', 'light', 'dark']);

function sanitizeSettings(raw: Partial<UserSettings> | null | undefined): UserSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SETTINGS };
  }

  const age =
    typeof raw.age === 'number' &&
    Number.isFinite(raw.age) &&
    raw.age >= AGE_MIN &&
    raw.age <= AGE_MAX
      ? Math.round(raw.age)
      : undefined;

  const restingHr =
    typeof raw.restingHr === 'number' &&
    Number.isFinite(raw.restingHr) &&
    raw.restingHr >= RESTING_HR_MIN &&
    raw.restingHr <= RESTING_HR_MAX
      ? Math.round(raw.restingHr)
      : undefined;

  const geminiApiKey =
    typeof raw.geminiApiKey === 'string' && raw.geminiApiKey.trim().length > 0
      ? raw.geminiApiKey.trim()
      : undefined;

  const geminiModel =
    typeof raw.geminiModel === 'string' && raw.geminiModel.trim().length > 0
      ? raw.geminiModel.trim()
      : DEFAULT_SETTINGS.geminiModel;

  const barkBaseUrl =
    typeof raw.barkBaseUrl === 'string' && raw.barkBaseUrl.trim().length > 0
      ? raw.barkBaseUrl.trim().replace(/\/+$/, '')
      : undefined;

  const theme: ThemeMode =
    raw.theme && VALID_THEMES.has(raw.theme) ? raw.theme : DEFAULT_SETTINGS.theme;

  const weeklyGoalKm =
    typeof raw.weeklyGoalKm === 'number' &&
    Number.isFinite(raw.weeklyGoalKm) &&
    raw.weeklyGoalKm >= WEEKLY_GOAL_MIN &&
    raw.weeklyGoalKm <= WEEKLY_GOAL_MAX
      ? Math.round(raw.weeklyGoalKm)
      : DEFAULT_SETTINGS.weeklyGoalKm;

  const metronomeBpm =
    typeof raw.metronomeBpm === 'number' &&
    Number.isFinite(raw.metronomeBpm) &&
    raw.metronomeBpm >= METRONOME_BPM_MIN &&
    raw.metronomeBpm <= METRONOME_BPM_MAX
      ? Math.round(raw.metronomeBpm)
      : DEFAULT_SETTINGS.metronomeBpm;

  return {
    age,
    restingHr,
    geminiApiKey,
    geminiModel,
    barkBaseUrl,
    soundEnabled: typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : true,
    hapticsEnabled: typeof raw.hapticsEnabled === 'boolean' ? raw.hapticsEnabled : true,
    theme,
    voiceEnabled: typeof raw.voiceEnabled === 'boolean' ? raw.voiceEnabled : true,
    weeklyGoalKm,
    metronomeBpm,
  };
}

export function loadSettings(): UserSettings {
  if (typeof localStorage === 'undefined') {
    return { ...DEFAULT_SETTINGS };
  }
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return sanitizeSettings(parsed);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(partial: Partial<UserSettings>): UserSettings {
  const current = loadSettings();
  const next = sanitizeSettings({ ...current, ...partial });
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }
  return next;
}

export function clearGeminiApiKey(): UserSettings {
  return saveSettings({ geminiApiKey: undefined });
}

export interface WarmupCompletionStats {
  warmupCount: number;
  cooldownCount: number;
  lastCompletedDate?: string;
}

export function loadWarmupStats(): WarmupCompletionStats {
  if (typeof localStorage === 'undefined') {
    return { warmupCount: 0, cooldownCount: 0 };
  }
  try {
    const raw = localStorage.getItem(WARMUP_STATS_KEY);
    if (!raw) return { warmupCount: 0, cooldownCount: 0 };
    const parsed = JSON.parse(raw) as Partial<WarmupCompletionStats>;
    return {
      warmupCount:
        typeof parsed.warmupCount === 'number' && parsed.warmupCount >= 0
          ? Math.floor(parsed.warmupCount)
          : 0,
      cooldownCount:
        typeof parsed.cooldownCount === 'number' && parsed.cooldownCount >= 0
          ? Math.floor(parsed.cooldownCount)
          : 0,
      lastCompletedDate:
        typeof parsed.lastCompletedDate === 'string'
          ? parsed.lastCompletedDate
          : undefined,
    };
  } catch {
    return { warmupCount: 0, cooldownCount: 0 };
  }
}

export function recordWarmupCompletion(mode: 'warmup' | 'cooldown'): WarmupCompletionStats {
  const prev = loadWarmupStats();
  const todayStr = new Date().toISOString().slice(0, 10);
  const next: WarmupCompletionStats = {
    warmupCount: mode === 'warmup' ? prev.warmupCount + 1 : prev.warmupCount,
    cooldownCount: mode === 'cooldown' ? prev.cooldownCount + 1 : prev.cooldownCount,
    lastCompletedDate: todayStr,
  };
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(WARMUP_STATS_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota failure
    }
  }
  return next;
}

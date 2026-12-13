import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  HeartPulse,
  KeyRound,
  Loader2,
  Moon,
  Sun,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import type { StoredRunRecord, ThemeMode, UserSettings } from '../../types/run';
import {
  AGE_MAX,
  AGE_MIN,
  AVAILABLE_GEMINI_MODELS,
  RESTING_HR_MAX,
  RESTING_HR_MIN,
  WEEKLY_GOAL_MAX,
  WEEKLY_GOAL_MIN,
  exportBackupJson,
  parseBackupJson,
} from '../../lib/storage';
import { calculateHrProfile, testGeminiConnection } from '../analyzer';
import { ShortcutsGuide } from './ShortcutsGuide';

interface SettingsPageProps {
  settings: UserSettings;
  runs: StoredRunRecord[];
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onRestoreBackup: (
    runs: StoredRunRecord[],
    restoredSettings?: Partial<UserSettings>
  ) => Promise<{ addedCount: number; skippedCount: number }>;
  onClearAllRuns: () => Promise<void>;
  onShowToast: (msg: string) => void;
  onNavigate: (hash: string) => void;
}

const THEME_OPTIONS: Array<{ id: ThemeMode; label: string }> = [
  { id: 'system', label: '跟随系统' },
  { id: 'light', label: '日间浅色' },
  { id: 'dark', label: '夜跑深色' },
];

export function SettingsPage({
  settings,
  runs,
  onUpdateSettings,
  onRestoreBackup,
  onClearAllRuns,
  onShowToast,
  onNavigate,
}: SettingsPageProps) {
  const [ageInput, setAgeInput] = useState(
    settings.age !== undefined ? String(settings.age) : ''
  );
  const [restingHrInput, setRestingHrInput] = useState(
    settings.restingHr !== undefined ? String(settings.restingHr) : ''
  );
  const [weeklyGoalInput, setWeeklyGoalInput] = useState(
    String(settings.weeklyGoalKm)
  );
  const [apiKeyInput, setApiKeyInput] = useState(settings.geminiApiKey ?? '');
  const [showKey, setShowKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setAgeInput(settings.age !== undefined ? String(settings.age) : '');
    setRestingHrInput(
      settings.restingHr !== undefined ? String(settings.restingHr) : ''
    );
    setWeeklyGoalInput(String(settings.weeklyGoalKm));
    setApiKeyInput(settings.geminiApiKey ?? '');
  }, [
    settings.age,
    settings.restingHr,
    settings.weeklyGoalKm,
    settings.geminiApiKey,
  ]);

  const draftHrSettings = useMemo<UserSettings>(() => {
    const parsedAge = ageInput.trim() ? Number(ageInput.trim()) : undefined;
    const parsedRhr = restingHrInput.trim()
      ? Number(restingHrInput.trim())
      : undefined;
    return {
      ...settings,
      age:
        parsedAge !== undefined &&
        Number.isFinite(parsedAge) &&
        parsedAge >= AGE_MIN &&
        parsedAge <= AGE_MAX
          ? parsedAge
          : settings.age,
      restingHr:
        parsedRhr !== undefined &&
        Number.isFinite(parsedRhr) &&
        parsedRhr >= RESTING_HR_MIN &&
        parsedRhr <= RESTING_HR_MAX
          ? parsedRhr
          : settings.restingHr,
    };
  }, [ageInput, restingHrInput, settings]);

  const hrProfile = useMemo(
    () => calculateHrProfile(draftHrSettings),
    [draftHrSettings]
  );

  const hasUnsavedHrChanges =
    ageInput.trim() !== (settings.age !== undefined ? String(settings.age) : '') ||
    restingHrInput.trim() !==
      (settings.restingHr !== undefined ? String(settings.restingHr) : '') ||
    weeklyGoalInput.trim() !== String(settings.weeklyGoalKm);

  const handleSaveHrProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAge = ageInput.trim() ? Number(ageInput.trim()) : undefined;
    const parsedRhr = restingHrInput.trim()
      ? Number(restingHrInput.trim())
      : undefined;
    const parsedGoal = weeklyGoalInput.trim()
      ? Number(weeklyGoalInput.trim())
      : settings.weeklyGoalKm;

    if (
      parsedAge !== undefined &&
      (!Number.isFinite(parsedAge) || parsedAge < AGE_MIN || parsedAge > AGE_MAX)
    ) {
      onShowToast(`年龄请输入 ${AGE_MIN}–${AGE_MAX} 之间的数字`);
      return;
    }

    const effectiveAge = parsedAge !== undefined ? Math.round(parsedAge) : 30;
    const estimatedMaxHr = Math.round(208 - 0.7 * effectiveAge);

    if (
      parsedRhr !== undefined &&
      (!Number.isFinite(parsedRhr) ||
        parsedRhr < RESTING_HR_MIN ||
        parsedRhr > RESTING_HR_MAX ||
        parsedRhr >= estimatedMaxHr - 30)
    ) {
      onShowToast(
        `静息心率请输入 ${RESTING_HR_MIN}–${Math.min(
          RESTING_HR_MAX,
          estimatedMaxHr - 31
        )} 之间的数字`
      );
      return;
    }

    if (
      !Number.isFinite(parsedGoal) ||
      parsedGoal < WEEKLY_GOAL_MIN ||
      parsedGoal > WEEKLY_GOAL_MAX
    ) {
      onShowToast(`每周跑量目标请输入 ${WEEKLY_GOAL_MIN}–${WEEKLY_GOAL_MAX} km`);
      return;
    }

    onUpdateSettings({
      age: parsedAge,
      restingHr: parsedRhr,
      weeklyGoalKm: Math.round(parsedGoal),
    });
    onShowToast('个人训练基准已保存');
  };

  const handleSaveApiKey = () => {
    const trimmed = apiKeyInput.trim();
    onUpdateSettings({ geminiApiKey: trimmed || undefined });
    setTestResult(null);
    onShowToast(trimmed ? '免费 API Key 已保存到本机' : '已清除 API Key');
  };

  const handleClearApiKey = () => {
    setApiKeyInput('');
    setTestResult(null);
    onUpdateSettings({ geminiApiKey: undefined });
    onShowToast('已清除本机保存的 API Key');
  };

  const handleTestKey = async () => {
    const keyToTest = apiKeyInput.trim() || settings.geminiApiKey || '';
    if (!keyToTest) {
      setTestResult({ ok: false, message: '请先输入 API Key 再测试连通性。' });
      return;
    }
    onUpdateSettings({ geminiApiKey: keyToTest });
    setTestingKey(true);
    setTestResult(null);
    const res = await testGeminiConnection(keyToTest, settings.geminiModel);
    setTestResult(res);
    setTestingKey(false);
  };

  const handleExportBackup = () => {
    const json = exportBackupJson(runs, settings);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `runbuddy-backup-${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast('已导出本地数据备份（已自动剥离 API Key）');
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      const { addedCount, skippedCount } = await onRestoreBackup(
        parsed.runs,
        parsed.settings
      );
      onShowToast(
        `备份导入完成：新增 ${addedCount} 条，跳过重复 ${skippedCount} 条`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : '读取备份文件失败');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 pt-4 pb-tabbar space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          设置与引导
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          所有数据与可选 Key 仅保存在本机浏览器，无任何云端上传
        </p>
      </div>

      {/* 0. 外观主题 */}
      <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 space-y-2.5 dark:bg-slate-900 dark:ring-slate-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {settings.theme === 'dark' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                外观与夜跑护眼模式
              </h2>
              <p className="text-[11px] text-slate-400">
                夜间户外热身与看复盘建议切换「夜跑深色」
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 rounded-2xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
          {THEME_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onUpdateSettings({ theme: opt.id })}
              className={`rounded-xl py-2 transition-all ${
                settings.theme === opt.id
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. 个人心率基准、每周跑量目标 & 提示开关 */}
      <form
        onSubmit={handleSaveHrProfile}
        className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 space-y-3.5 dark:bg-slate-900 dark:ring-slate-800"
      >
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-rose-50 text-rose-500 dark:bg-rose-950/60 dark:text-rose-400">
            <HeartPulse className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              个人训练与心率基准
            </h2>
            <p className="text-[11px] text-slate-400">
              用于计算 Z1–Z5 训练区间与本周目标进度
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              年龄（岁）
            </label>
            <input
              type="number"
              min={AGE_MIN}
              max={AGE_MAX}
              value={ageInput}
              onChange={(e) => setAgeInput(e.target.value)}
              placeholder="默认 30"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              静息心率
            </label>
            <input
              type="number"
              min={RESTING_HR_MIN}
              max={RESTING_HR_MAX}
              value={restingHrInput}
              onChange={(e) => setRestingHrInput(e.target.value)}
              placeholder="例如 58"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              周目标 (km)
            </label>
            <input
              type="number"
              min={WEEKLY_GOAL_MIN}
              max={WEEKLY_GOAL_MAX}
              value={weeklyGoalInput}
              onChange={(e) => setWeeklyGoalInput(e.target.value)}
              placeholder="15"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </div>

        {/* 实时区间预览 */}
        <div className="rounded-2xl bg-slate-50 p-3 space-y-1.5 dark:bg-slate-800/70">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              当前算法：
              {hrProfile.method === 'karvonen'
                ? 'Karvonen 储备心率法'
                : 'Tanaka 估算公式'}
              {hrProfile.isDefaultAge ? '（暂按 30 岁）' : ''}
            </span>
            <span className="text-slate-500 tabular-nums dark:text-slate-400">
              HRmax {hrProfile.maxHr} bpm
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {hrProfile.zones.map((z) => (
              <span
                key={z.zone}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-slate-200/70 tabular-nums dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: z.color }}
                />
                {z.zone} {z.minBpm}-{z.maxBpm}
              </span>
            ))}
          </div>
        </div>

        <button
          type="submit"
          className="w-full rounded-2xl bg-slate-900 py-2.5 text-xs font-bold text-white active:scale-[0.98] dark:bg-blue-600"
        >
          {hasUnsavedHrChanges ? '保存训练基准（有未保存修改）' : '保存训练基准'}
        </button>

        {/* 热身声音、语音教练与震动 */}
        <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          <label className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
            <span>热身 / 拉伸倒计时提示音</span>
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#2563EB]"
            />
          </label>
          <label className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
            <span>热身中文语音教练播报（动作与换边）</span>
            <input
              type="checkbox"
              checked={settings.voiceEnabled}
              onChange={(e) => onUpdateSettings({ voiceEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#2563EB]"
            />
          </label>
          <label className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
            <span>动作切换震动反馈（部分设备支持）</span>
            <input
              type="checkbox"
              checked={settings.hapticsEnabled}
              onChange={(e) =>
                onUpdateSettings({ hapticsEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-[#2563EB]"
            />
          </label>
        </div>
      </form>

      {/* 2. 可选免费 AI 配置 */}
      <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 space-y-3 dark:bg-slate-900 dark:ring-slate-800">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400">
            <KeyRound className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              可选 · 免费 Gemini API Key
            </h2>
            <p className="text-[11px] text-slate-400">
              不填也可使用「一键复制提示词」贴到免费网页版 Gemini
            </p>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Google AI Studio API Key
          </label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="AIza..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-3 pr-9 font-mono text-xs text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <button
                type="button"
                aria-label={showKey ? '隐藏 Key' : '显示 Key'}
                onClick={() => setShowKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {showKey ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            模型选择
          </label>
          <select
            value={settings.geminiModel}
            onChange={(e) => onUpdateSettings({ geminiModel: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-violet-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {AVAILABLE_GEMINI_MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
            {!AVAILABLE_GEMINI_MODELS.some((m) => m.id === settings.geminiModel) && (
              <option value={settings.geminiModel}>{settings.geminiModel}</option>
            )}
          </select>
        </div>

        {testResult && (
          <div
            className={`flex items-start gap-2 rounded-2xl px-3 py-2 text-xs ${
              testResult.ok
                ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{testResult.message}</span>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handleSaveApiKey}
            className="rounded-xl bg-violet-600 py-2 text-xs font-bold text-white active:scale-95"
          >
            保存 Key
          </button>
          <button
            type="button"
            disabled={testingKey}
            onClick={handleTestKey}
            className="flex items-center justify-center gap-1 rounded-xl bg-slate-100 py-2 text-xs font-semibold text-slate-700 active:scale-95 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-200"
          >
            {testingKey && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{testingKey ? '测试中' : '测试连通'}</span>
          </button>
          <button
            type="button"
            onClick={handleClearApiKey}
            className="rounded-xl bg-slate-100 py-2 text-xs font-semibold text-rose-600 active:scale-95 dark:bg-slate-800 dark:text-rose-400"
          >
            清除 Key
          </button>
        </div>
      </div>

      {/* 3. iOS 快捷指令 & Bark 向导 */}
      <ShortcutsGuide
        barkBaseUrl={settings.barkBaseUrl}
        onUpdateBarkBaseUrl={(url) => onUpdateSettings({ barkBaseUrl: url })}
        onShowToast={onShowToast}
        onNavigate={onNavigate}
      />

      {/* 4. 本地数据备份 */}
      <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 space-y-3 dark:bg-slate-900 dark:ring-slate-800">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            本地数据备份与管理
          </h2>
          <p className="text-[11px] text-slate-400">
            当前本地共保存 {runs.length} 次跑步记录（导出文件不含 API Key）
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExportBackup}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Download className="h-4 w-4" />
            <span>导出 JSON 备份</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Upload className="h-4 w-4" />
            <span>恢复 JSON 备份</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleFileImport}
          />
        </div>

        {runs.length > 0 && (
          <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
            {confirmClear ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-rose-600 dark:text-rose-400">
                  确定清空全部 {runs.length} 条本地记录？
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onClearAllRuns();
                      setConfirmClear(false);
                      onShowToast('已清空所有本地跑步记录');
                    }}
                    className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    确认清空
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="flex w-full items-center justify-center gap-1.5 py-1 text-xs font-medium text-rose-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>清空本地跑步记录</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

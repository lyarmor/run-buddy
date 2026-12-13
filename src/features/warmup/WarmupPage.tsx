import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flame,
  Lightbulb,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  StoredRunRecord,
  UserSettings,
  WarmupDurationPreset,
} from '../../types/run';
import { formatCountdown, formatDuration } from '../../lib/format';
import {
  loadWarmupStats,
  recordWarmupCompletion,
  type WarmupCompletionStats,
} from '../../lib/storage';
import { analyzeRun } from '../analyzer';
import { CadenceMetronomeCard } from './CadenceMetronomeCard';
import { ExerciseIllustration } from './ExerciseIllustration';
import {
  WARMUP_PRESET_LABELS,
  getScaledExercises,
  getTotalDurationSec,
  type WarmupMode,
} from './exercises';
import { useIntervalTimer } from './useIntervalTimer';
import { useScreenWakeLock } from './wakeLock';

interface WarmupPageProps {
  initialMode: WarmupMode;
  settings: UserSettings;
  latestRun?: StoredRunRecord;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onToggleSound: () => void;
  onNavigate: (hash: string) => void;
}

export function WarmupPage({
  initialMode,
  settings,
  latestRun,
  onUpdateSettings,
  onToggleSound,
  onNavigate,
}: WarmupPageProps) {
  const [mode, setMode] = useState<WarmupMode>(initialMode);
  const [preset, setPreset] = useState<WarmupDurationPreset>('standard');
  const [pendingSwitchMode, setPendingSwitchMode] = useState<WarmupMode | null>(null);
  const [warmupStats, setWarmupStats] = useState<WarmupCompletionStats>(() =>
    loadWarmupStats()
  );

  useEffect(() => {
    setMode(initialMode);
    setPendingSwitchMode(null);
  }, [initialMode]);

  const exercises = useMemo(
    () => getScaledExercises(mode, preset),
    [mode, preset]
  );
  const totalSec = useMemo(
    () => getTotalDurationSec(mode, preset),
    [mode, preset]
  );

  const latestTip = useMemo(() => {
    if (!latestRun) return null;
    const analysis =
      latestRun.analysisSnapshot ?? analyzeRun(latestRun, settings);
    const tip = analysis.nextRunTips[0];
    if (!tip) return null;
    return {
      runId: latestRun.id,
      title: tip.title,
      target: tip.target,
    };
  }, [latestRun, settings]);

  const handleTimerComplete = useCallback(() => {
    const updated = recordWarmupCompletion(mode);
    setWarmupStats(updated);
  }, [mode]);

  const timer = useIntervalTimer({
    exercises,
    soundEnabled: settings.soundEnabled,
    voiceEnabled: settings.voiceEnabled,
    hapticsEnabled: settings.hapticsEnabled,
    onComplete: handleTimerComplete,
  });

  const isTimerActive = timer.status === 'running' || timer.status === 'paused';
  useScreenWakeLock(timer.status === 'running');

  const isWarmup = mode === 'warmup';
  const accentBg = isWarmup ? 'bg-[#2563EB]' : 'bg-sky-500';
  const accentText = isWarmup
    ? 'text-[#2563EB] dark:text-blue-400'
    : 'text-sky-600 dark:text-sky-400';
  const ringStroke = isWarmup ? '#2563EB' : '#0EA5E9';
  const nextExercise = exercises[timer.currentIndex + 1];
  const totalCheckins = warmupStats.warmupCount + warmupStats.cooldownCount;

  const applyModeSwitch = (nextMode: WarmupMode) => {
    setPendingSwitchMode(null);
    setMode(nextMode);
    onNavigate(nextMode === 'cooldown' ? '#/run?mode=cooldown' : '#/run');
  };

  const handleModeSwitch = (nextMode: WarmupMode) => {
    if (nextMode === mode) return;
    if (isTimerActive) {
      setPendingSwitchMode(nextMode);
      return;
    }
    applyModeSwitch(nextMode);
  };

  // Ring geometry
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - timer.exerciseProgress);

  return (
    <div className="mx-auto max-w-md px-4 pt-3 pb-tabbar">
      {/* 顶部模式切换 + 语音/提示音开关 */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="grid flex-1 grid-cols-2 rounded-2xl bg-slate-200/75 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => handleModeSwitch('warmup')}
            className={`rounded-xl py-2 text-xs font-semibold transition-all ${
              isWarmup
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            跑前动态热身
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('cooldown')}
            className={`rounded-xl py-2 text-xs font-semibold transition-all ${
              !isWarmup
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            跑后静态拉伸
          </button>
        </div>

        <button
          type="button"
          onClick={() => onUpdateSettings({ voiceEnabled: !settings.voiceEnabled })}
          aria-label={settings.voiceEnabled ? '关闭语音教练' : '开启语音教练'}
          title={settings.voiceEnabled ? '语音教练：开' : '语音教练：关'}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border shadow-xs active:scale-95 ${
            settings.voiceEnabled
              ? 'border-blue-200 bg-blue-50 text-[#2563EB] dark:border-blue-800/60 dark:bg-blue-950/60 dark:text-blue-400'
              : 'border-slate-200 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-900'
          }`}
        >
          {settings.voiceEnabled ? (
            <Mic className="h-4.5 w-4.5" />
          ) : (
            <MicOff className="h-4.5 w-4.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          aria-label={settings.soundEnabled ? '关闭提示音' : '开启提示音'}
          title={settings.soundEnabled ? '提示音：开' : '提示音：关'}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-600 shadow-xs active:scale-95 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
        >
          {settings.soundEnabled ? (
            <Volume2 className="h-4.5 w-4.5 text-slate-700 dark:text-slate-200" />
          ) : (
            <VolumeX className="h-4.5 w-4.5 text-slate-400" />
          )}
        </button>
      </div>

      {pendingSwitchMode && (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200">
          <span>
            切换至「{pendingSwitchMode === 'cooldown' ? '跑后拉伸' : '跑前热身'}」将重置当前计时
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPendingSwitchMode(null)}
              className="rounded-xl bg-white px-2.5 py-1 font-semibold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => applyModeSwitch(pendingSwitchMode)}
              className="rounded-xl bg-amber-600 px-2.5 py-1 font-bold text-white"
            >
              确认切换
            </button>
          </div>
        </div>
      )}

      {/* 待机首屏 */}
      {timer.status === 'idle' && (
        <div className="space-y-4">
          {/* 今日开跑锦囊（联动上次复盘） */}
          {isWarmup && latestTip && (
            <button
              type="button"
              onClick={() => onNavigate(`#/review/${latestTip.runId}`)}
              className="flex w-full items-start gap-3 rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50/90 to-sky-50/70 p-3.5 text-left transition-transform active:scale-[0.99] dark:border-blue-900/50 dark:from-blue-950/60 dark:to-sky-950/40"
            >
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-white">
                <Compass className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#2563EB] dark:text-blue-400">
                    今日开跑锦囊 · 来自上次复盘
                  </span>
                  <span className="text-[10px] font-medium text-slate-400">
                    查看详情 →
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                  {latestTip.title}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {latestTip.target}
                </p>
              </div>
            </button>
          )}

          {/* 主热身卡片 */}
          <div className="relative overflow-hidden rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  isWarmup
                    ? 'bg-blue-50 text-[#2563EB] dark:bg-blue-950/70 dark:text-blue-300'
                    : 'bg-sky-50 text-sky-600 dark:bg-sky-950/70 dark:text-sky-300'
                }`}
              >
                {isWarmup ? (
                  <Flame className="h-3.5 w-3.5" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {isWarmup ? '出门前 · 动态激活' : '跑完后 · 静态放松'}
              </span>

              {totalCheckins > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                  <Trophy className="h-3 w-3" />
                  累计完成 {totalCheckins} 次
                </span>
              )}
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isWarmup ? '跑前动态热身' : '跑后静态拉伸'}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              {isWarmup
                ? '先唤醒脚踝、髋关节和心肺，再稳稳开启手表体能训练。'
                : '下肢与核心深度放松，缓解小腿与膝周紧张，减少明天酸痛。'}
            </p>

            {/* 时长档位选择 */}
            <div className="mt-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                {(['quick', 'standard', 'deep'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPreset(p)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      preset === p
                        ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {WARMUP_PRESET_LABELS[p]}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="rounded-xl bg-slate-100 px-2.5 py-1 font-medium text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-200">
                  {formatDuration(totalSec)}
                </span>
                <span className="rounded-xl bg-slate-100 px-2.5 py-1 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {exercises.length} 个动作
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => timer.start(0)}
              className={`mt-5 flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-base font-bold text-white shadow-md transition-transform active:scale-[0.98] ${accentBg}`}
            >
              <Play className="h-5 w-5 fill-current" />
              {isWarmup
                ? `开始 ${formatDuration(totalSec)} 跑前热身`
                : `开始 ${formatDuration(totalSec)} 跑后拉伸`}
            </button>
          </div>

          {/* 步频节拍校准器 */}
          <CadenceMetronomeCard
            bpm={settings.metronomeBpm}
            soundEnabled={settings.soundEnabled}
            onChangeBpm={(nextBpm) => onUpdateSettings({ metronomeBpm: nextBpm })}
          />

          {/* 动作队列预览 */}
          <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
            <div className="mb-3 flex items-center justify-between px-1">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                动作序列一览
              </h2>
              <span className="text-xs text-slate-400">点击任意动作可直达该步</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {exercises.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => timer.start(idx)}
                  className="flex w-full items-center justify-between py-3 px-1 text-left transition-colors active:bg-slate-50 dark:active:bg-slate-800/60"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                        isWarmup
                          ? 'bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-300'
                          : 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-300'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {item.name}
                      </p>
                      <p className="truncate text-xs text-slate-400">{item.targetTag}</p>
                    </div>
                  </div>
                  <span className="ml-2 shrink-0 text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                    {item.durationSec}s
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 进行中 / 暂停中 */}
      {isTimerActive && timer.currentExercise && (
        <div className="space-y-4">
          {/* 总进度条 */}
          <div className="rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className="tabular-nums">
                第 {timer.currentIndex + 1} / {exercises.length} 个动作
              </span>
              <span className="tabular-nums">
                剩余总计 {formatCountdown(timer.totalRemainingSec)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-200 ${accentBg}`}
                style={{
                  width: `${Math.min(100, Math.round(timer.totalProgress * 100))}%`,
                }}
              />
            </div>
          </div>

          {/* 主动作卡片 */}
          <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {timer.currentExercise.targetTag}
              </span>
              {timer.isHalfwayReached && (
                <span className="animate-pulse rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-700 dark:bg-amber-950/70 dark:text-amber-300">
                  时间过半 · 记得换边
                </span>
              )}
            </div>

            <h2 className="mt-3 text-center text-xl font-bold text-slate-900 dark:text-white">
              {timer.currentExercise.name}
            </h2>

            <div className="mt-4 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <ExerciseIllustration
                exerciseId={timer.currentExercise.id}
                mode={mode}
              />

              {/* 环形倒计时 */}
              <div className="relative flex h-32 w-32 items-center justify-center">
                <svg className="h-32 w-32 -rotate-90" viewBox="0 0 128 128">
                  <circle
                    cx="64"
                    cy="64"
                    r={radius}
                    fill="none"
                    className="stroke-slate-200 dark:stroke-slate-700"
                    strokeWidth="9"
                  />
                  <circle
                    cx="64"
                    cy="64"
                    r={radius}
                    fill="none"
                    stroke={ringStroke}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    className="transition-[stroke-dashoffset] duration-150 ease-linear"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums dark:text-white">
                    {timer.exerciseRemainingSec}
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">
                    {timer.status === 'paused' ? '已暂停' : '秒'}
                  </span>
                </div>
              </div>
            </div>

            {/* 两句动作要点 */}
            <div className="mt-5 space-y-2 rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/70">
              {timer.currentExercise.cues.map((cue, idx) => (
                <p
                  key={cue}
                  className="flex items-start gap-2 text-sm leading-snug text-slate-700 dark:text-slate-200"
                >
                  <span className={`mt-0.5 text-xs font-bold ${accentText}`}>
                    0{idx + 1}
                  </span>
                  <span>{cue}</span>
                </p>
              ))}
              <p className="flex items-start gap-1.5 pt-1 text-xs text-slate-500 dark:text-slate-400">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                <span>{timer.currentExercise.tip}</span>
              </p>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-100/80 px-3 py-2 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              {nextExercise ? (
                <>
                  <span>下一个：{nextExercise.name}</span>
                  <span className="font-semibold tabular-nums">
                    {nextExercise.durationSec}s
                  </span>
                </>
              ) : (
                <span className="w-full text-center font-medium text-slate-600 dark:text-slate-300">
                  最后一个动作，坚持完成即可！
                </span>
              )}
            </div>
          </div>

          {/* 底部单手控制条 */}
          <div className="grid grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={timer.prev}
              disabled={timer.currentIndex === 0}
              className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-white py-3 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-900/5 disabled:opacity-40 active:scale-95 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-800"
            >
              <ChevronLeft className="h-5 w-5" />
              <span>上一个</span>
            </button>

            <button
              type="button"
              onClick={timer.togglePause}
              className={`col-span-2 flex items-center justify-center gap-2 rounded-2xl py-3.5 text-base font-bold text-white shadow-md active:scale-95 ${accentBg}`}
            >
              {timer.status === 'running' ? (
                <>
                  <Pause className="h-5 w-5 fill-current" />
                  <span>暂停</span>
                </>
              ) : (
                <>
                  <Play className="h-5 w-5 fill-current" />
                  <span>继续</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={timer.next}
              className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-white py-3 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-900/5 active:scale-95 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-800"
            >
              <ChevronRight className="h-5 w-5" />
              <span>跳过</span>
            </button>
          </div>

          <button
            type="button"
            onClick={timer.reset}
            className="flex w-full items-center justify-center gap-1.5 py-2 text-xs font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            退出并重置计时
          </button>
        </div>
      )}

      {/* 完成态 */}
      {timer.status === 'completed' && (
        <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
          <div
            className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${
              isWarmup
                ? 'bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-400'
                : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
            }`}
          >
            <CheckCircle2 className="h-9 w-9" />
          </div>

          <h2 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
            {isWarmup
              ? '热身完成，现在可以开启 Apple Watch 体能训练了'
              : '跑后拉伸完成，双腿轻松多了！'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            {isWarmup
              ? '关节与心肺已充分预热。前 1 公里先稳稳找节奏，跑完打开「复盘」一键导入手表数据。'
              : '记得小口多次补充温水或电解质，今天可以好好休息等待下一次轻快出发。'}
          </p>

          {isWarmup && latestTip && (
            <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50/70 p-3 text-left dark:border-blue-900/50 dark:bg-blue-950/40">
              <p className="text-[11px] font-bold text-[#2563EB] dark:text-blue-400">
                今日带着这个小目标出发：
              </p>
              <p className="mt-0.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                {latestTip.target}
              </p>
            </div>
          )}

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigate('#/review')}
              className={`w-full rounded-2xl py-3.5 text-sm font-bold text-white shadow-md active:scale-[0.98] ${accentBg}`}
            >
              {isWarmup ? '跑完回来？前往「复盘」导入数据' : '返回「复盘」查看跑步记录'}
            </button>

            <button
              type="button"
              onClick={() => timer.reset()}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 py-3 text-sm font-semibold text-slate-700 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RotateCcw className="h-4 w-4" />
              重新来一遍
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

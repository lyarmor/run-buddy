import { useMemo, useState } from 'react';
import {
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type {
  NormalizedRunData,
  PromptScenario,
  RunAnalysis,
  StoredRunRecord,
  UserSettings,
} from '../../types/run';
import { formatDateTime } from '../../lib/format';
import { copyToClipboard } from '../../lib/clipboard';
import { SimpleMarkdown } from '../../components/SimpleMarkdown';
import { buildCoachPrompt, generateGeminiReview } from '../analyzer';

interface AiCoachPanelProps {
  run: StoredRunRecord;
  analysis: RunAnalysis;
  settings: UserSettings;
  recentRuns: NormalizedRunData[];
  onSaveAiReview: (
    runId: string,
    review: NonNullable<StoredRunRecord['aiReview']>
  ) => Promise<void>;
  onNavigate: (hash: string) => void;
}

const SCENARIO_OPTIONS: Array<{ id: PromptScenario; label: string }> = [
  { id: 'review', label: '当次深度复盘' },
  { id: 'injury_form', label: '跑姿防伤诊断' },
  { id: 'weekly_plan', label: '下周课表规划' },
];

export function AiCoachPanel({
  run,
  analysis,
  settings,
  recentRuns,
  onSaveAiReview,
  onNavigate,
}: AiCoachPanelProps) {
  const [scenario, setScenario] = useState<PromptScenario>('review');
  const [copied, setCopied] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const promptText = useMemo(
    () => buildCoachPrompt(run, analysis, settings, recentRuns, scenario),
    [run, analysis, settings, recentRuns, scenario]
  );

  const handleCopyPrompt = async () => {
    const ok = await copyToClipboard(promptText);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } else {
      setShowPrompt(true);
    }
  };

  const handleGenerateAiReview = async () => {
    if (!settings.geminiApiKey) return;
    setLoadingAi(true);
    setAiError(null);
    try {
      const content = await generateGeminiReview(
        promptText,
        settings.geminiApiKey,
        settings.geminiModel
      );
      await onSaveAiReview(run.id, {
        content,
        model: settings.geminiModel,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : '生成 AI 点评失败，请稍后重试。'
      );
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 space-y-3.5 dark:bg-slate-900 dark:ring-slate-800">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              AI 教练深度扩展
            </h3>
            <p className="text-[11px] text-slate-400">
              含分段、EF/TRIMP、主观体感与最近 3 次对比
            </p>
          </div>
        </div>
      </div>

      {/* 场景切换胶囊 */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1 text-[11px] font-semibold dark:bg-slate-800">
        {SCENARIO_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setScenario(opt.id)}
            className={`rounded-xl py-1.5 transition-all ${
              scenario === opt.id
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* 轨道一：永久免费 · 一键复制结构化 Prompt */}
      <div className="space-y-2 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            轨道一 · 免费网页深聊（推荐）
          </span>
          <button
            type="button"
            onClick={() => setShowPrompt((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400"
          >
            <span>{showPrompt ? '收起提示词' : '预览内容'}</span>
            {showPrompt ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={handleCopyPrompt}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white active:scale-[0.98] dark:bg-slate-700"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-400" />
              <span>已复制！直接贴到网页版 Gemini / Antigravity</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              <span>
                复制「{SCENARIO_OPTIONS.find((s) => s.id === scenario)?.label}」提示词
              </span>
            </>
          )}
        </button>

        {showPrompt && (
          <textarea
            readOnly
            rows={8}
            value={promptText}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-[11px] leading-relaxed text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          />
        )}
      </div>

      {/* 轨道二：可选免费 Gemini API 直连 */}
      <div className="rounded-2xl border border-violet-100 bg-violet-50/40 p-3 space-y-2.5 dark:border-violet-900/50 dark:bg-violet-950/20">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            轨道二 · 页内 AI 深度点评
          </span>
          {run.aiReview && (
            <span className="text-[10px] text-slate-400">
              {run.aiReview.model} · {formatDateTime(run.aiReview.generatedAt)}
            </span>
          )}
        </div>

        {!settings.geminiApiKey ? (
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>填写 Google AI Studio 免费 Key 后可直接在页内生成点评。</span>
            <button
              type="button"
              onClick={() => onNavigate('#/settings')}
              className="shrink-0 font-semibold text-violet-600 dark:text-violet-400"
            >
              去设置 →
            </button>
          </div>
        ) : (
          <>
            {aiError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                {aiError}
              </div>
            )}

            {run.aiReview ? (
              <div className="space-y-2">
                <div className="rounded-xl bg-white p-3 ring-1 ring-violet-100 dark:bg-slate-900 dark:ring-violet-900/40">
                  <SimpleMarkdown content={run.aiReview.content} />
                </div>
                <button
                  type="button"
                  disabled={loadingAi}
                  onClick={handleGenerateAiReview}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 disabled:opacity-50 dark:text-violet-400"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingAi ? 'animate-spin' : ''}`} />
                  <span>{loadingAi ? '重新生成中...' : '按当前场景重新生成'}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={loadingAi}
                onClick={handleGenerateAiReview}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-2.5 text-xs font-bold text-white shadow-xs active:scale-[0.98] disabled:opacity-60"
              >
                {loadingAi ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>正在请 AI 教练分析...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>生成 AI 深度点评</span>
                  </>
                )}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

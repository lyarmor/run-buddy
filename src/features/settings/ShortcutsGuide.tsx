import { useEffect, useState } from 'react';
import {
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  PlayCircle,
  Smartphone,
} from 'lucide-react';
import { copyToClipboard } from '../../lib/clipboard';
import {
  buildSamplePayloads,
  encodeBase64Url,
  getShortcutJsonTemplate,
} from '../importer';

interface ShortcutsGuideProps {
  barkBaseUrl?: string;
  onUpdateBarkBaseUrl: (url: string) => void;
  onShowToast?: (msg: string) => void;
  onNavigate: (hash: string) => void;
}

export function ShortcutsGuide({
  barkBaseUrl,
  onUpdateBarkBaseUrl,
  onShowToast,
  onNavigate,
}: ShortcutsGuideProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showSteps, setShowSteps] = useState(false);
  const [showJson, setShowJson] = useState(false);
  const [barkInput, setBarkInput] = useState(barkBaseUrl ?? '');

  useEffect(() => {
    setBarkInput(barkBaseUrl ?? '');
  }, [barkBaseUrl]);

  const originBase =
    typeof window !== 'undefined'
      ? window.location.href.split('#')[0].split('?')[0].replace(/\/+$/, '')
      : 'https://你的部署域名';

  const barkTargetTemplate = `${originBase}/#/import?d=`;
  const clipboardUrl = `${originBase}/#/import?from=clipboard`;
  const cleanBarkPrefix = barkInput.trim().replace(/\/+$/, '');
  const barkPushPreview = `${cleanBarkPrefix || 'https://api.day.app/你的BarkKey'}/跑步复盘已就绪/点击查看配速心率分析与跑后拉伸?url=${encodeURIComponent(barkTargetTemplate)}<Base64URL>`;
  const jsonTemplate = getShortcutJsonTemplate();

  const copyText = async (key: string, text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2200);
      onShowToast?.('已复制到剪贴板');
    } else {
      onShowToast?.('自动复制受限，请长按文本手动复制');
    }
  };

  const handleTestBarkLoop = () => {
    const sample = buildSamplePayloads()[1];
    // 使用轻量压缩版示例测试 URL 导入闭环
    const compactSample = {
      v: 1,
      start: sample.start,
      durationSec: sample.durationSec,
      distanceKm: sample.distanceKm,
      kcal: sample.kcal,
      hr: sample.hr,
      speed: sample.speed,
      cadence: sample.cadence,
    };
    const token = encodeBase64Url(compactSample);
    onNavigate(`#/import?d=${token}`);
  };

  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/5 space-y-3.5 dark:bg-slate-900 dark:ring-slate-800">
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-400">
          <BellRing className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            iOS 快捷指令 & Bark 自动复盘向导
          </h2>
          <p className="text-[11px] text-slate-400">
            自动拼接当前站点域名，跑完手表结束训练即可弹出通知
          </p>
        </div>
      </div>

      {/* 专属 URL 模板 */}
      <div className="space-y-2.5 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/60">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              1. Bark 跳转 URL 前缀（后接 Base64URL 数据）
            </span>
            <button
              type="button"
              onClick={() => copyText('barkPrefix', barkTargetTemplate)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] dark:text-blue-400"
            >
              {copiedKey === 'barkPrefix' ? (
                <>
                  <Check className="h-3 w-3" />
                  <span>已复制</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>复制</span>
                </>
              )}
            </button>
          </div>
          <code className="mt-1 block break-all rounded-xl bg-white px-2.5 py-2 text-[11px] text-slate-700 ring-1 ring-slate-200/70 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700">
            {barkTargetTemplate}
          </code>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              2. 剪贴板一键导入直达链接（无长度限制兜底）
            </span>
            <button
              type="button"
              onClick={() => copyText('clipboardUrl', clipboardUrl)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] dark:text-blue-400"
            >
              {copiedKey === 'clipboardUrl' ? (
                <>
                  <Check className="h-3 w-3" />
                  <span>已复制</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>复制</span>
                </>
              )}
            </button>
          </div>
          <code className="mt-1 block break-all rounded-xl bg-white px-2.5 py-2 text-[11px] text-slate-700 ring-1 ring-slate-200/70 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700">
            {clipboardUrl}
          </code>
        </div>
      </div>

      {/* 可选 Bark 服务器地址预览 */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
          你的 Bark 推送地址（可选，仅用于生成请求预览）
        </label>
        <input
          type="url"
          value={barkInput}
          onChange={(e) => setBarkInput(e.target.value)}
          onBlur={() => onUpdateBarkBaseUrl(barkInput)}
          placeholder="https://api.day.app/你的Key"
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />
        <div className="rounded-xl bg-slate-900 p-2.5 text-[10px] leading-relaxed text-slate-200 break-all font-mono">
          {barkPushPreview}
        </div>
      </div>

      {/* 测试闭环按钮 */}
      <button
        type="button"
        onClick={handleTestBarkLoop}
        className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-blue-200 bg-blue-50/70 py-2.5 text-xs font-bold text-[#2563EB] active:scale-[0.98] dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-blue-300"
      >
        <PlayCircle className="h-4 w-4" />
        <span>模拟点击 Bark 通知链接，测试自动导入闭环</span>
      </button>

      {/* 分步设置指引 */}
      <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setShowSteps((v) => !v)}
          className="flex w-full items-center justify-between py-1 text-xs font-semibold text-slate-700 dark:text-slate-200"
        >
          <span className="inline-flex items-center gap-1.5">
            <Smartphone className="h-3.5 w-3.5 text-slate-500" />
            <span>查看快捷指令 & 主屏幕安装步骤</span>
          </span>
          {showSteps ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {showSteps && (
          <ol className="mt-2 space-y-2 rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 list-decimal pl-7 dark:bg-slate-800/70 dark:text-slate-300">
            <li>
              <strong className="text-slate-800 dark:text-slate-100">读取体能训练：</strong>
              在 iPhone「快捷指令」中添加「查找体能训练」，筛选类型为「跑步」、按开始日期降序、限制 1 条。
            </li>
            <li>
              <strong className="text-slate-800 dark:text-slate-100">读取时间窗样本：</strong>
              分别添加「查找健康样本」（心率、跑步速度、步频等），过滤条件设为介于该次训练的「开始日期」与「结束日期」之间。
            </li>
            <li>
              <strong className="text-slate-800 dark:text-slate-100">打包 JSON（无需自己换算单位）：</strong>
              用「词典」按下方模板拼接字段；若列表太长，建议直接用逗号或换行拼接文本，前端会自动识别 `m/s`、`km/h` 并过滤 `0` 值。
            </li>
            <li>
              <strong className="text-slate-800 dark:text-slate-100">设置自动化联动 Bark：</strong>
              在「快捷指令 → 自动化」新增「体能训练 → 跑步结束时（立即运行）」，将 JSON 做 Base64 编码后拼到上方 Bark URL；若样本点极多，则改为「拷贝到剪贴板」并「打开 URL」跳转剪贴板导入页。
            </li>
            <li>
              <strong className="text-slate-800 dark:text-slate-100">添加到主屏幕：</strong>
              在 iPhone Safari 打开本页面，点击底部「分享 → 添加到主屏幕」，即可全屏离线使用。
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={() => setShowJson((v) => !v)}
          className="mt-1 flex w-full items-center justify-between py-1 text-xs font-semibold text-slate-700 dark:text-slate-200"
        >
          <span>查看快捷指令 JSON 数据契约模板</span>
          {showJson ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {showJson && (
          <div className="mt-2 space-y-2">
            <pre className="overflow-x-auto rounded-2xl bg-slate-900 p-3 text-[11px] leading-relaxed text-slate-100">
              {jsonTemplate}
            </pre>
            <button
              type="button"
              onClick={() => copyText('jsonTemplate', jsonTemplate)}
              className="w-full rounded-xl bg-slate-100 py-2 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {copiedKey === 'jsonTemplate' ? '已复制 JSON 模板' : '复制 JSON 模板'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

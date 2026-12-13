import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ClipboardPaste, Loader2 } from 'lucide-react';
import type { NormalizedRunData } from '../../types/run';
import {
  ImportError,
  decodeBase64Url,
  normalizeRunPayload,
  parseRawImportInput,
} from './index';

interface ImportRouteHandlerProps {
  queryParams: URLSearchParams;
  onImportRun: (run: NormalizedRunData) => Promise<{ existed: boolean; id: string }>;
  onOpenClipboardModal: () => void;
  onNavigate: (hash: string) => void;
}

export function ImportRouteHandler({
  queryParams,
  onImportRun,
  onOpenClipboardModal,
  onNavigate,
}: ImportRouteHandlerProps) {
  const dataToken = queryParams.get('d');
  const fromMode = queryParams.get('from');

  const [status, setStatus] = useState<'processing' | 'clipboard' | 'error'>(
    dataToken ? 'processing' : 'clipboard'
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const processedTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!dataToken) {
      processedTokenRef.current = null;
      setStatus('clipboard');
      setErrorMessage(null);
      return;
    }

    if (processedTokenRef.current === dataToken) {
      return;
    }
    processedTokenRef.current = dataToken;

    let cancelled = false;
    setStatus('processing');
    setErrorMessage(null);

    const runImport = async () => {
      try {
        const decoded = decodeBase64Url(dataToken);
        const normalized = normalizeRunPayload(decoded, 'bark');
        const { id } = await onImportRun(normalized);
        if (!cancelled) {
          onNavigate(`#/review/${id}`);
        }
      } catch (err) {
        if (!cancelled) {
          setStatus('error');
          setErrorMessage(
            err instanceof ImportError || err instanceof Error
              ? err.message
              : '链接数据解析失败，请改用剪贴板导入。'
          );
        }
      }
    };

    void runImport();
    return () => {
      cancelled = true;
    };
  }, [dataToken, onImportRun, onNavigate]);

  const handleClipboardRead = async () => {
    setErrorMessage(null);
    if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      setErrorMessage('当前浏览器不支持自动读取剪贴板，请直接粘贴 JSON 到下方文本框。');
      return;
    }
    setSubmitting(true);
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setErrorMessage('剪贴板为空，请确认已从 iOS 快捷指令拷贝跑步数据。');
        return;
      }
      const decodedOrRaw = parseRawImportInput(text);
      const normalized = normalizeRunPayload(decodedOrRaw, 'clipboard');
      const { id } = await onImportRun(normalized);
      onNavigate(`#/review/${id}`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : '未能自动读取剪贴板，请手动粘贴到下方文本框中导入。'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualPasteImport = async () => {
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const raw = parseRawImportInput(pasteText);
      const normalized = normalizeRunPayload(raw, 'clipboard');
      const { id } = await onImportRun(normalized);
      onNavigate(`#/review/${id}`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : '文本格式解析失败，请检查导入内容。'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 pt-6 pb-tabbar">
      {status === 'processing' && (
        <div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800">
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-[#2563EB]" />
          <h1 className="mt-4 text-lg font-bold text-slate-900 dark:text-slate-100">
            正在解析本次跑步数据...
          </h1>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            正在进行单位换算、去重入库与运动科学诊断
          </p>
        </div>
      )}

      {status === 'error' && (
        <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-900/5 space-y-4 dark:bg-slate-900 dark:ring-slate-800">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">
                链接中的数据未完整识别
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-rose-600 dark:text-rose-400">
                {errorMessage}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onOpenClipboardModal}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2563EB] py-3.5 text-sm font-bold text-white shadow-sm active:scale-[0.98]"
            >
              <ClipboardPaste className="h-4.5 w-4.5" />
              <span>改用剪贴板 / 文件导入</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('#/review')}
              className="w-full rounded-2xl bg-slate-100 py-3 text-sm font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              返回复盘列表
            </button>
          </div>
        </div>
      )}

      {status === 'clipboard' && (
        <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-900/5 space-y-4 dark:bg-slate-900 dark:ring-slate-800">
          <div>
            <span className="inline-block rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-300">
              {fromMode === 'clipboard' ? '快捷指令剪贴板通道' : '数据导入'}
            </span>
            <h1 className="mt-2 text-xl font-bold text-slate-900 dark:text-slate-100">
              点击读取剪贴板跑步数据
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              受 iOS Safari 隐私规则限制，需要你手动点一下下方按钮完成剪贴板读取并生成复盘。
            </p>
          </div>

          {errorMessage && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              {errorMessage}
            </div>
          )}

          <button
            type="button"
            disabled={submitting}
            onClick={handleClipboardRead}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2563EB] py-3.5 text-sm font-bold text-white shadow-md active:scale-[0.98] disabled:opacity-60"
          >
            <ClipboardPaste className="h-4.5 w-4.5" />
            <span>{submitting ? '正在导入...' : '立即从剪贴板导入'}</span>
          </button>

          <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
              兜底方案：若无法自动读取，请长按粘贴到此处：
            </label>
            <textarea
              rows={4}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="在此粘贴 JSON、GPX/TCX 或导入链接..."
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="button"
              disabled={submitting || !pasteText.trim()}
              onClick={handleManualPasteImport}
              className="w-full rounded-2xl bg-slate-900 py-3 text-sm font-semibold text-white disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900"
            >
              {submitting ? '正在导入...' : '导入粘贴内容'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('#/review')}
            className="w-full py-1 text-center text-xs font-medium text-slate-400"
          >
            取消并返回复盘列表
          </button>
        </div>
      )}
    </div>
  );
}

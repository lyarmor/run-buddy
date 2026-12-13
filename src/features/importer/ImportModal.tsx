import { useEffect, useRef, useState } from 'react';
import {
  ClipboardPaste,
  FileSpreadsheet,
  FileUp,
  Sparkles,
  X,
} from 'lucide-react';
import type { NormalizedRunData } from '../../types/run';
import {
  ImportError,
  getNormalizedSampleRuns,
  normalizeRunPayload,
  parseNumericField,
  parseRawImportInput,
} from './index';

export type ImportModalTab = 'clipboard' | 'manual' | 'sample';

interface ImportModalProps {
  isOpen: boolean;
  initialTab?: ImportModalTab;
  onClose: () => void;
  onImportRuns: (runs: NormalizedRunData[]) => Promise<void>;
}

function getLocalDateTimeDefault(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}

export function ImportModal({
  isOpen,
  initialTab = 'clipboard',
  onClose,
  onImportRuns,
}: ImportModalProps) {
  const [tab, setTab] = useState<ImportModalTab>(initialTab);
  const [rawText, setRawText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Manual entry fields
  const [startLocal, setStartLocal] = useState(getLocalDateTimeDefault);
  const [distanceKmStr, setDistanceKmStr] = useState('5.00');
  const [durationStr, setDurationStr] = useState('30:00');
  const [kcalStr, setKcalStr] = useState('');
  const [avgHrStr, setAvgHrStr] = useState('');
  const [avgCadenceStr, setAvgCadenceStr] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setErrorMsg(null);
      setStartLocal(getLocalDateTimeDefault());
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const parseTextAndImport = async (input: string) => {
    const trimmed = input.trim();
    if (!trimmed) {
      setErrorMsg('请先粘贴快捷指令生成的 JSON、GPX/TCX 文本或导入链接。');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const jsonOrPayload = parseRawImportInput(trimmed);
      const normalized = normalizeRunPayload(jsonOrPayload, 'clipboard');
      await onImportRuns([normalized]);
      setRawText('');
      onClose();
    } catch (err) {
      if (err instanceof ImportError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(err instanceof Error ? err.message : '导入失败，请检查数据格式。');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleReadClipboard = async () => {
    setErrorMsg(null);
    if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      setErrorMsg('当前浏览器不支持自动读取剪贴板，请直接长按粘贴到下方输入框。');
      return;
    }
    try {
      const clipText = await navigator.clipboard.readText();
      if (!clipText.trim()) {
        setErrorMsg('剪贴板目前是空的，请先运行 iOS 快捷指令拷贝跑步数据，或手动粘贴到下方。');
        return;
      }
      setRawText(clipText);
      await parseTextAndImport(clipText);
    } catch {
      setErrorMsg('未能自动读取剪贴板权限，请点击下方输入框长按「粘贴」再点导入。');
    }
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const fileList = Array.from(files);
    e.target.value = '';

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const parsedRuns: NormalizedRunData[] = [];
      for (const file of fileList) {
        const text = await file.text();
        const jsonOrPayload = parseRawImportInput(text);
        parsedRuns.push(normalizeRunPayload(jsonOrPayload, 'file'));
      }
      await onImportRuns(parsedRuns);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : '文件解析失败，请确认选择的是有效的 .gpx / .tcx / .json 文件。'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const distanceKm = parseNumericField(distanceKmStr);
    const durationSec = parseNumericField(durationStr);

    if (!distanceKm || distanceKm <= 0) {
      setErrorMsg('请输入有效的跑步距离（公里），例如 5.12。');
      return;
    }
    if (!durationSec || durationSec <= 0) {
      setErrorMsg('请输入有效的跑步时长，例如 32:15 或 1935（秒）。');
      return;
    }

    const parsedDate = startLocal ? new Date(startLocal) : new Date();
    const startIso = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    const kcal = parseNumericField(kcalStr);
    const avgHr = parseNumericField(avgHrStr);
    const avgCadence = parseNumericField(avgCadenceStr);

    setSubmitting(true);
    try {
      const normalized = normalizeRunPayload(
        {
          v: 1,
          start: startIso,
          distanceKm,
          durationSec,
          kcal,
          hr: avgHr ? [avgHr] : undefined,
          cadence: avgCadence ? [avgCadence] : undefined,
        },
        'manual'
      );
      await onImportRuns([normalized]);
      setKcalStr('');
      setAvgHrStr('');
      setAvgCadenceStr('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '保存失败，请检查输入数值。');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoadSamples = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const samples = getNormalizedSampleRuns();
      await onImportRuns(samples);
      onClose();
    } catch {
      setErrorMsg('载入示例数据失败，请重试。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 backdrop-blur-[2px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="导入跑步数据"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-6 shadow-2xl sm:rounded-3xl safe-bottom max-h-[90vh] overflow-y-auto dark:bg-slate-900 dark:ring-1 dark:ring-slate-800">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            导入跑步数据
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 active:scale-95 dark:bg-slate-800 dark:text-slate-400"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* 模式切换 */}
        <div className="mt-3 grid grid-cols-3 rounded-2xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setTab('clipboard');
              setErrorMsg(null);
            }}
            className={`rounded-xl py-2 transition-all ${
              tab === 'clipboard'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            剪贴板 / 文件
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('manual');
              setErrorMsg(null);
            }}
            className={`rounded-xl py-2 transition-all ${
              tab === 'manual'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            手动基础录入
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('sample');
              setErrorMsg(null);
            }}
            className={`rounded-xl py-2 transition-all ${
              tab === 'sample'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            示例数据
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs leading-relaxed text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        {tab === 'clipboard' && (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={handleReadClipboard}
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-[#2563EB] py-3.5 text-xs font-bold text-white shadow-sm active:scale-[0.98] disabled:opacity-60"
              >
                <ClipboardPaste className="h-4 w-4" />
                <span>{submitting ? '正在解析...' : '剪贴板一键导入'}</span>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-2xl border border-blue-200 bg-blue-50/70 py-3.5 text-xs font-bold text-[#2563EB] active:scale-[0.98] disabled:opacity-60 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-300"
              >
                <FileUp className="h-4 w-4" />
                <span>导入 GPX / TCX</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".gpx,.tcx,.json,application/gpx+xml,application/xml,text/xml,application/json"
                className="hidden"
                onChange={handleFilesSelected}
              />
            </div>

            <div className="relative">
              <label className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
                或直接在此粘贴 JSON、Base64URL 链接或 GPX / TCX 内容：
              </label>
              <textarea
                rows={4}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={'{\n  "v": 1,\n  "start": "2026-11-25T19:30:00+08:00",\n  "durationSec": 1935,\n  "distanceKm": 5.12\n}'}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              />
            </div>

            <button
              type="button"
              disabled={submitting || !rawText.trim()}
              onClick={() => parseTextAndImport(rawText)}
              className="w-full rounded-2xl bg-slate-900 py-3 text-sm font-semibold text-white disabled:opacity-40 active:scale-[0.98] dark:bg-slate-100 dark:text-slate-900"
            >
              解析上方文本并生成复盘
            </button>
          </div>
        )}

        {tab === 'manual' && (
          <form onSubmit={handleManualSubmit} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                开始时间
              </label>
              <input
                type="datetime-local"
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  距离 (km) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.05"
                  value={distanceKmStr}
                  onChange={(e) => setDistanceKmStr(e.target.value)}
                  placeholder="5.12"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 tabular-nums focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  时长 (分:秒 或秒) *
                </label>
                <input
                  type="text"
                  value={durationStr}
                  onChange={(e) => setDurationStr(e.target.value)}
                  placeholder="32:15"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 tabular-nums focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  热量 (kcal)
                </label>
                <input
                  type="number"
                  min="1"
                  value={kcalStr}
                  onChange={(e) => setKcalStr(e.target.value)}
                  placeholder="选填"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 tabular-nums focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  均心率 (bpm)
                </label>
                <input
                  type="number"
                  min="40"
                  max="230"
                  value={avgHrStr}
                  onChange={(e) => setAvgHrStr(e.target.value)}
                  placeholder="选填"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 tabular-nums focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  均步频 (spm)
                </label>
                <input
                  type="number"
                  min="80"
                  max="240"
                  value={avgCadenceStr}
                  onChange={(e) => setAvgCadenceStr(e.target.value)}
                  placeholder="选填"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 tabular-nums focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2563EB] py-3.5 text-sm font-bold text-white shadow-sm active:scale-[0.98] disabled:opacity-60"
            >
              <FileSpreadsheet className="h-4.5 w-4.5" />
              <span>{submitting ? '正在保存...' : '保存并生成复盘'}</span>
            </button>
          </form>
        )}

        {tab === 'sample' && (
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl bg-blue-50/80 p-3.5 text-xs leading-relaxed text-slate-700 dark:bg-blue-950/40 dark:text-slate-300">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                一键载入 3 次典型跑步示例（含完整跑姿、离线轨迹与周期对比）：
              </p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-600 dark:text-slate-400">
                <li>5.0 km 前快后慢掉速跑（低步频、大触地时间示范）</li>
                <li>6.2 km 稳健有氧负分段跑（黄金心率、高 EF 与轨迹示范）</li>
                <li>8.0 km 后程心脏漂移跑（配速稳但心率上飘示范）</li>
              </ul>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleLoadSamples}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2563EB] py-3.5 text-sm font-bold text-white shadow-sm active:scale-[0.98]"
            >
              <Sparkles className="h-4.5 w-4.5" />
              <span>{submitting ? '正在载入...' : '立即载入 3 条示例数据'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

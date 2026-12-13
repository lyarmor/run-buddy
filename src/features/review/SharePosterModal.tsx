import { useEffect, useRef, useState } from 'react';
import { Download, Share2, X } from 'lucide-react';
import type {
  PersonalRecordBadge,
  RunAnalysis,
  StoredRunRecord,
} from '../../types/run';
import { formatDistance } from '../../lib/format';
import { renderSharePosterCanvas } from './posterRenderer';

interface SharePosterModalProps {
  isOpen: boolean;
  run: StoredRunRecord;
  analysis: RunAnalysis;
  prs: PersonalRecordBadge[];
  onClose: () => void;
}

export function SharePosterModal({
  isOpen,
  run,
  analysis,
  prs,
  onClose,
}: SharePosterModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [canSystemShare, setCanSystemShare] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderSharePosterCanvas(canvas, run, analysis, prs);
    setPreviewUrl(canvas.toDataURL('image/png'));
    setCanSystemShare(
      typeof navigator !== 'undefined' && typeof navigator.share === 'function'
    );
  }, [isOpen, run, analysis, prs]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const fileName = `runbuddy-${run.start.slice(0, 10)}-${formatDistance(run.distanceKm)}km.png`;

  const handleDownload = () => {
    if (!previewUrl) return;
    const a = document.createElement('a');
    a.href = previewUrl;
    a.download = fileName;
    a.click();
  };

  const handleShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof navigator.share !== 'function') {
      handleDownload();
      return;
    }
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (!blob) {
        handleDownload();
        return;
      }
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `RunBuddy ${formatDistance(run.distanceKm)}km 跑步复盘`,
          files: [file],
        });
      } else {
        handleDownload();
      }
    } catch {
      // User cancelled system share sheet
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="分享跑步复盘海报"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-3xl bg-white p-4 shadow-2xl dark:bg-slate-900 dark:ring-1 dark:ring-slate-800 space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            高清跑步复盘海报
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭海报弹窗"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <canvas ref={canvasRef} className="hidden" />

        <div className="overflow-hidden rounded-2xl bg-slate-950 ring-1 ring-slate-900/10">
          {previewUrl && (
            <img
              src={previewUrl}
              alt="RunBuddy 跑步复盘分享海报"
              className="mx-auto max-h-[58vh] w-auto object-contain"
            />
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center justify-center gap-1.5 rounded-2xl bg-slate-100 py-3 text-xs font-bold text-slate-800 active:scale-[0.98] dark:bg-slate-800 dark:text-slate-100"
          >
            <Download className="h-4 w-4" />
            <span>保存 PNG 图片</span>
          </button>

          {canSystemShare ? (
            <button
              type="button"
              onClick={handleShare}
              className="flex items-center justify-center gap-1.5 rounded-2xl bg-[#2563EB] py-3 text-xs font-bold text-white shadow-sm active:scale-[0.98]"
            >
              <Share2 className="h-4 w-4" />
              <span>系统分享</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl bg-[#2563EB] py-3 text-xs font-bold text-white shadow-sm active:scale-[0.98]"
            >
              完成
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

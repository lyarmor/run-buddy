import { RefreshCw, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export function PwaUpdateBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh && !offlineReady) {
    return null;
  }

  return (
    <div className="mx-auto max-w-md px-4 pt-2">
      {needRefresh ? (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-slate-900 px-3.5 py-2.5 text-xs text-white shadow-md">
          <span>发现 RunBuddy 新版本，更新不会影响本地数据</span>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void updateServiceWorker(true)}
              className="inline-flex items-center gap-1 rounded-xl bg-[#2563EB] px-2.5 py-1 text-[11px] font-bold text-white"
            >
              <RefreshCw className="h-3 w-3" />
              <span>立即更新</span>
            </button>
            <button
              type="button"
              aria-label="关闭更新提示"
              onClick={() => setNeedRefresh(false)}
              className="p-1 text-slate-400"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-emerald-50 px-3.5 py-2 text-xs text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:ring-emerald-900">
          <span>已缓存离线资源，户外无网也能正常热身与看复盘</span>
          <button
            type="button"
            aria-label="关闭离线提示"
            onClick={() => setOfflineReady(false)}
            className="p-0.5 text-emerald-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

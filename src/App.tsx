import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import type {
  NormalizedRunData,
  StoredRunRecord,
  UserSettings,
} from './types/run';
import { parseHashRoute } from './lib/router';
import { useThemeEffect } from './lib/theme';
import {
  clearAllRuns,
  deleteRun,
  getAllRuns,
  getRunById,
  loadSettings,
  putRunIdempotent,
  saveSettings,
  updateRun,
} from './lib/storage';
import { analyzeRun } from './features/analyzer';
import {
  ImportModal,
  getNormalizedSampleRuns,
  type ImportModalTab,
} from './features/importer';
import type { RunMetaPatch } from './features/review/ReviewPage';
import { WarmupPage } from './features/warmup';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PwaUpdateBanner } from './components/PwaUpdateBanner';
import { TabBar, type AppTab } from './components/TabBar';

const ReviewPage = lazy(() =>
  import('./features/review/ReviewPage').then((m) => ({ default: m.ReviewPage }))
);
const SettingsPage = lazy(() =>
  import('./features/settings/SettingsPage').then((m) => ({
    default: m.SettingsPage,
  }))
);
const ImportRouteHandler = lazy(() =>
  import('./features/importer/ImportRouteHandler').then((m) => ({
    default: m.ImportRouteHandler,
  }))
);

function RouteLoadingFallback() {
  return (
    <div className="mx-auto max-w-md px-4 pt-6 pb-tabbar space-y-3">
      <div className="h-24 animate-pulse rounded-3xl bg-white/80 ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800" />
      <div className="h-36 animate-pulse rounded-3xl bg-white/80 ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-slate-800" />
    </div>
  );
}

export function App() {
  const [hash, setHash] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.hash || '#/run' : '#/run'
  );
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [runs, setRuns] = useState<StoredRunRecord[]>([]);
  const [isLoadingRuns, setIsLoadingRuns] = useState(true);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importModalTab, setImportModalTab] = useState<ImportModalTab>('clipboard');
  const [toast, setToast] = useState<string | null>(null);

  useThemeEffect(settings.theme);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refreshRuns = useCallback(async () => {
    try {
      const all = await getAllRuns();
      setRuns(all);
    } finally {
      setIsLoadingRuns(false);
    }
  }, []);

  useEffect(() => {
    void refreshRuns();
  }, [refreshRuns]);

  useEffect(() => {
    const onHashChange = () => {
      setHash(window.location.hash || '#/run');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((nextHash: string) => {
    const normalizedHash = nextHash.startsWith('#') ? nextHash : `#${nextHash}`;
    if (typeof window !== 'undefined') {
      window.location.hash = normalizedHash;
      window.scrollTo(0, 0);
    }
    setHash(normalizedHash);
  }, []);

  const route = parseHashRoute(hash);

  const handleUpdateSettings = useCallback((partial: Partial<UserSettings>) => {
    const updated = saveSettings(partial);
    setSettings(updated);
  }, []);

  const handleImportSingleRun = useCallback(
    async (run: NormalizedRunData): Promise<{ existed: boolean; id: string }> => {
      const snapshot = analyzeRun(run, settings);
      const record: StoredRunRecord = {
        ...run,
        analysisSnapshot: snapshot,
      };
      const { record: saved, existed } = await putRunIdempotent(record);
      await refreshRuns();
      showToast(
        existed
          ? '该跑步记录已存在，已为你打开原复盘'
          : '已导入本次跑步并生成科学复盘'
      );
      return { existed, id: saved.id };
    },
    [refreshRuns, settings, showToast]
  );

  const handleImportRunsBatch = useCallback(
    async (items: NormalizedRunData[]) => {
      let addedCount = 0;
      let existedCount = 0;
      let firstId = '';

      for (const item of items) {
        const snapshot = analyzeRun(item, settings);
        const { record, existed } = await putRunIdempotent({
          ...item,
          analysisSnapshot: snapshot,
        });
        if (!firstId) firstId = record.id;
        if (existed) existedCount += 1;
        else addedCount += 1;
      }

      await refreshRuns();

      if (items.length === 1) {
        showToast(
          existedCount > 0
            ? '该跑步记录已存在，已为你打开原复盘'
            : '已成功导入本次跑步！'
        );
      } else {
        showToast(
          addedCount > 0
            ? `已导入 ${addedCount} 条跑步记录${existedCount > 0 ? `（跳过 ${existedCount} 条重复）` : ''}`
            : '所选记录均已存在，已保留原记录'
        );
      }

      if (firstId) {
        navigate(`#/review/${firstId}`);
      }
    },
    [navigate, refreshRuns, settings, showToast]
  );

  const handleQuickLoadSamples = useCallback(async () => {
    const samples = getNormalizedSampleRuns();
    await handleImportRunsBatch(samples);
  }, [handleImportRunsBatch]);

  const handleDeleteRun = useCallback(
    async (id: string) => {
      await deleteRun(id);
      await refreshRuns();
      showToast('已删除该条跑步记录');
    },
    [refreshRuns, showToast]
  );

  const handleSaveAiReview = useCallback(
    async (
      runId: string,
      review: NonNullable<StoredRunRecord['aiReview']>
    ) => {
      const latest = (await getRunById(runId)) ?? runs.find((r) => r.id === runId);
      if (!latest) return;
      const updated: StoredRunRecord = {
        ...latest,
        aiReview: review,
      };
      await updateRun(updated);
      await refreshRuns();
      showToast('AI 深度点评已保存到本地');
    },
    [refreshRuns, runs, showToast]
  );

  const handleUpdateRunMeta = useCallback(
    async (runId: string, patch: RunMetaPatch) => {
      const latest = (await getRunById(runId)) ?? runs.find((r) => r.id === runId);
      if (!latest) return;
      const mergedBase: NormalizedRunData = {
        ...latest,
        ...patch,
      };
      const updated: StoredRunRecord = {
        ...mergedBase,
        analysisSnapshot: analyzeRun(mergedBase, settings),
      };
      await updateRun(updated);
      await refreshRuns();
      showToast('已更新跑步记录备注与标签');
    },
    [refreshRuns, runs, settings, showToast]
  );

  const handleRestoreBackup = useCallback(
    async (
      restoredRuns: StoredRunRecord[],
      restoredSettings?: Partial<UserSettings>
    ) => {
      if (restoredSettings) {
        const { geminiApiKey: _ignoreKey, ...safePartial } = restoredSettings;
        handleUpdateSettings(safePartial);
      }
      let addedCount = 0;
      let skippedCount = 0;
      for (const r of restoredRuns) {
        const { existed } = await putRunIdempotent(r);
        if (existed) skippedCount += 1;
        else addedCount += 1;
      }
      await refreshRuns();
      return { addedCount, skippedCount };
    },
    [handleUpdateSettings, refreshRuns]
  );

  const handleClearAllRuns = useCallback(async () => {
    await clearAllRuns();
    await refreshRuns();
  }, [refreshRuns]);

  const openImportModal = useCallback((tab: ImportModalTab = 'clipboard') => {
    setImportModalTab(tab);
    setImportModalOpen(true);
  }, []);

  const activeTab: AppTab = route.tab === 'import' ? 'review' : route.tab;

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900 safe-top dark:bg-[#0B1120] dark:text-slate-100">
      <PwaUpdateBanner />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 top-4 z-50 w-[90%] max-w-sm -translate-x-1/2 rounded-2xl bg-slate-900/95 px-4 py-2.5 text-center text-xs font-semibold text-white shadow-lg dark:bg-slate-800 dark:ring-1 dark:ring-slate-700"
        >
          {toast}
        </div>
      )}

      <ErrorBoundary onResetHome={() => navigate('#/run')}>
        <main>
          {route.tab === 'run' && (
            <WarmupPage
              initialMode={route.warmupMode}
              settings={settings}
              latestRun={runs[0]}
              onUpdateSettings={handleUpdateSettings}
              onToggleSound={() =>
                handleUpdateSettings({ soundEnabled: !settings.soundEnabled })
              }
              onNavigate={navigate}
            />
          )}

          {route.tab === 'review' && (
            <Suspense fallback={<RouteLoadingFallback />}>
              <ReviewPage
                runs={runs}
                isLoading={isLoadingRuns}
                selectedRunId={route.selectedRunId}
                settings={settings}
                onSelectRun={(id) => navigate(`#/review/${id}`)}
                onBackToList={() => navigate('#/review')}
                onDeleteRun={handleDeleteRun}
                onSaveAiReview={handleSaveAiReview}
                onUpdateRunMeta={handleUpdateRunMeta}
                onOpenImport={openImportModal}
                onQuickLoadSamples={handleQuickLoadSamples}
                onNavigate={navigate}
              />
            </Suspense>
          )}

          {route.tab === 'import' && (
            <Suspense fallback={<RouteLoadingFallback />}>
              <ImportRouteHandler
                queryParams={route.queryParams}
                onImportRun={handleImportSingleRun}
                onOpenClipboardModal={() => openImportModal('clipboard')}
                onNavigate={navigate}
              />
            </Suspense>
          )}

          {route.tab === 'settings' && (
            <Suspense fallback={<RouteLoadingFallback />}>
              <SettingsPage
                settings={settings}
                runs={runs}
                onUpdateSettings={handleUpdateSettings}
                onRestoreBackup={handleRestoreBackup}
                onClearAllRuns={handleClearAllRuns}
                onShowToast={showToast}
                onNavigate={navigate}
              />
            </Suspense>
          )}
        </main>
      </ErrorBoundary>

      <TabBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (tab === 'run') navigate('#/run');
          else if (tab === 'review') navigate('#/review');
          else navigate('#/settings');
        }}
      />

      <ImportModal
        isOpen={importModalOpen}
        initialTab={importModalTab}
        onClose={() => setImportModalOpen(false)}
        onImportRuns={handleImportRunsBatch}
      />
    </div>
  );
}

export default App;

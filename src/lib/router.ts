import type { WarmupMode } from '../features/warmup';
import type { AppTab } from '../components/TabBar';

export interface ParsedRoute {
  tab: AppTab | 'import';
  warmupMode: WarmupMode;
  selectedRunId?: string;
  queryParams: URLSearchParams;
}

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parseHashRoute(hashStr: string): ParsedRoute {
  const cleaned = (hashStr || '').replace(/^#/, '') || '/run';
  const qIdx = cleaned.indexOf('?');
  const pathPart = qIdx >= 0 ? cleaned.slice(0, qIdx) : cleaned;
  const queryPart = qIdx >= 0 ? cleaned.slice(qIdx + 1) : '';
  const queryParams = new URLSearchParams(queryPart);
  const path = pathPart.startsWith('/') ? pathPart : `/${pathPart}`;

  if (path === '/import') {
    return { tab: 'import', warmupMode: 'warmup', queryParams };
  }
  if (path === '/settings') {
    return { tab: 'settings', warmupMode: 'warmup', queryParams };
  }
  if (path === '/review' || path.startsWith('/review/')) {
    const rawId = path.startsWith('/review/') ? path.slice('/review/'.length) : '';
    const selectedRunId = rawId
      ? safeDecodeURIComponent(rawId).trim() || undefined
      : undefined;
    return {
      tab: 'review',
      warmupMode: 'warmup',
      selectedRunId,
      queryParams,
    };
  }

  const mode: WarmupMode =
    queryParams.get('mode') === 'cooldown' ? 'cooldown' : 'warmup';
  return { tab: 'run', warmupMode: mode, queryParams };
}

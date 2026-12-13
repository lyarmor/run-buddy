import type { StoredRunRecord } from '../../types/run';

const DB_NAME = 'run-buddy-db';
const DB_VERSION = 1;
const STORE_NAME = 'runs';
const FALLBACK_KEY = 'runbuddy:runs-fallback:v1';

function sortRunsDesc(runs: StoredRunRecord[]): StoredRunRecord[] {
  return [...runs].sort((a, b) => {
    const ta = new Date(a.start).getTime();
    const tb = new Date(b.start).getTime();
    if (!Number.isNaN(ta) && !Number.isNaN(tb)) {
      return tb - ta;
    }
    return b.importedAt.localeCompare(a.importedAt);
  });
}

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function readFallbackRuns(): StoredRunRecord[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredRunRecord[]) : [];
  } catch {
    return [];
  }
}

function writeFallbackRuns(runs: StoredRunRecord[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(runs));
  } catch {
    // Ignore quota failure
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('by_start', 'start', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('打开本地数据库失败'));
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let settled = false;
    let reqResult: T;
    let hasResult = false;

    const finishReject = (err: unknown) => {
      if (settled) return;
      settled = true;
      try {
        db.close();
      } catch {
        // Ignore close error
      }
      reject(err instanceof Error ? err : new Error('数据库操作失败'));
    };

    const tx = db.transaction(STORE_NAME, mode);
    const store = tx.objectStore(STORE_NAME);
    const req = fn(store);

    req.onsuccess = () => {
      reqResult = req.result;
      hasResult = true;
      if (mode === 'readonly' && !settled) {
        settled = true;
        resolve(reqResult);
      }
    };
    req.onerror = () => finishReject(req.error ?? new Error('数据库请求失败'));

    tx.oncomplete = () => {
      try {
        db.close();
      } catch {
        // Ignore close error
      }
      if (!settled && hasResult) {
        settled = true;
        resolve(reqResult);
      }
    };
    tx.onerror = () => finishReject(tx.error ?? new Error('数据库事务失败'));
    tx.onabort = () => finishReject(tx.error ?? new Error('数据库事务已中止'));
  });
}

export async function getAllRuns(): Promise<StoredRunRecord[]> {
  if (!hasIndexedDb()) {
    return sortRunsDesc(readFallbackRuns());
  }
  try {
    const all = await withStore<StoredRunRecord[]>('readonly', (store) => store.getAll());
    return sortRunsDesc(all ?? []);
  } catch {
    return sortRunsDesc(readFallbackRuns());
  }
}

export async function getRunById(id: string): Promise<StoredRunRecord | undefined> {
  if (!hasIndexedDb()) {
    return readFallbackRuns().find((r) => r.id === id);
  }
  try {
    return await withStore<StoredRunRecord | undefined>('readonly', (store) => store.get(id));
  } catch {
    return readFallbackRuns().find((r) => r.id === id);
  }
}

export async function putRunIdempotent(
  record: StoredRunRecord
): Promise<{ record: StoredRunRecord; existed: boolean }> {
  const existing = await getRunById(record.id);
  if (existing) {
    return { record: existing, existed: true };
  }

  if (!hasIndexedDb()) {
    const current = readFallbackRuns();
    writeFallbackRuns([record, ...current]);
    return { record, existed: false };
  }

  try {
    await withStore('readwrite', (store) => store.put(record));
    return { record, existed: false };
  } catch {
    const current = readFallbackRuns();
    writeFallbackRuns([record, ...current]);
    return { record, existed: false };
  }
}

export async function updateRun(record: StoredRunRecord): Promise<void> {
  if (!hasIndexedDb()) {
    const current = readFallbackRuns().filter((r) => r.id !== record.id);
    writeFallbackRuns([record, ...current]);
    return;
  }
  try {
    await withStore('readwrite', (store) => store.put(record));
  } catch {
    const current = readFallbackRuns().filter((r) => r.id !== record.id);
    writeFallbackRuns([record, ...current]);
  }
}

export async function deleteRun(id: string): Promise<void> {
  if (!hasIndexedDb()) {
    writeFallbackRuns(readFallbackRuns().filter((r) => r.id !== id));
    return;
  }
  try {
    await withStore('readwrite', (store) => store.delete(id));
  } catch {
    writeFallbackRuns(readFallbackRuns().filter((r) => r.id !== id));
  }
}

export async function clearAllRuns(): Promise<void> {
  if (!hasIndexedDb()) {
    writeFallbackRuns([]);
    return;
  }
  try {
    await withStore('readwrite', (store) => store.clear());
  } catch {
    writeFallbackRuns([]);
  }
}

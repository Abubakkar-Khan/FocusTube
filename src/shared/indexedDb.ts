import type { ClassificationResult, DiagnosticEvent, FeedbackRecord } from './types';

const DB_NAME = 'focustube_db';
const DB_VERSION = 1;
const STORE_CACHE = 'classification_cache';
const STORE_FEEDBACK = 'feedback_records';
const STORE_DIAGNOSTICS = 'diagnostic_events';

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_CACHE)) {
          db.createObjectStore(STORE_CACHE, { keyPath: 'videoId' });
        }
        if (!db.objectStoreNames.contains(STORE_FEEDBACK)) {
          db.createObjectStore(STORE_FEEDBACK, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_DIAGNOSTICS)) {
          db.createObjectStore(STORE_DIAGNOSTICS, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function getCachedClassification(
  videoId: string,
  modelVersion: string,
): Promise<ClassificationResult | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CACHE, 'readonly');
      const store = tx.objectStore(STORE_CACHE);
      const req = store.get(videoId);
      req.onsuccess = () => {
        const result = req.result as ClassificationResult | undefined;
        if (!result || result.modelVersion !== modelVersion) {
          resolve(null);
          return;
        }
        resolve(result);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function putCachedClassification(result: ClassificationResult): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_CACHE, 'readwrite');
      tx.objectStore(STORE_CACHE).put(result);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function saveFeedbackRecord(record: FeedbackRecord): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_FEEDBACK, 'readwrite');
      tx.objectStore(STORE_FEEDBACK).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function listFeedbackRecords(): Promise<FeedbackRecord[]> {
  const db = await openDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_FEEDBACK, 'readonly');
      const req = tx.objectStore(STORE_FEEDBACK).getAll();
      req.onsuccess = () => {
        const rows = (req.result as FeedbackRecord[] | undefined) ?? [];
        resolve(rows.sort((a, b) => b.createdAt - a.createdAt));
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function logDiagnosticEvent(event: DiagnosticEvent): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_DIAGNOSTICS, 'readwrite');
      tx.objectStore(STORE_DIAGNOSTICS).put(event);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearAllLocalData(): Promise<void> {
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction([STORE_CACHE, STORE_FEEDBACK, STORE_DIAGNOSTICS], 'readwrite');
        tx.objectStore(STORE_CACHE).clear();
        tx.objectStore(STORE_FEEDBACK).clear();
        tx.objectStore(STORE_DIAGNOSTICS).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
}

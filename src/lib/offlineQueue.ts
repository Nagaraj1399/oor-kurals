import type { LanguageCode } from '../../shared/constants.ts';

/**
 * Offline recording queue stored strictly in browser IndexedDB on this phone only.
 * NEVER used for Path 3 (fraud) recordings — Path 3 stays in React memory only until the tab closes.
 */
export type OfflineQueueScope =
  | 'home_triage'
  | 'street_new'
  | 'street_add'
  | 'street_followup'
  | 'unsafe_new'
  | 'unsafe_add';

export interface OfflineRecordingItem {
  id: string;
  scope: OfflineQueueScope;
  targetId?: string;
  languageCode: LanguageCode | 'unknown';
  audioBase64: string;
  createdAt: string;
  label?: string;
}

const DB_NAME = 'oor_kural_offline_queue_v1';
const STORE_NAME = 'recordings';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveOfflineRecording(
  item: Omit<OfflineRecordingItem, 'id' | 'createdAt'>
): Promise<OfflineRecordingItem> {
  const full: OfflineRecordingItem = {
    ...item,
    id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  };
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(full);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to write offline recording'));
    });
  } finally {
    db.close();
  }
  return full;
}

export async function listOfflineRecordings(
  scope?: OfflineQueueScope,
  targetId?: string
): Promise<OfflineRecordingItem[]> {
  try {
    const db = await openDb();
    try {
      const all = await new Promise<OfflineRecordingItem[]>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve((req.result as OfflineRecordingItem[]) ?? []);
        req.onerror = () => reject(req.error ?? new Error('Failed to read offline recordings'));
      });
      return all
        .filter((item) => {
          if (scope && item.scope !== scope) return false;
          if (targetId && item.targetId !== targetId) return false;
          return true;
        })
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    } finally {
      db.close();
    }
  } catch {
    return [];
  }
}

export async function deleteOfflineRecording(id: string): Promise<void> {
  try {
    const db = await openDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to delete offline recording'));
      });
    } finally {
      db.close();
    }
  } catch {
    // Ignore storage deletion failures
  }
}

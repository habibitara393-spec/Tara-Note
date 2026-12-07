import type { SavedRecordingMeta, ToolId } from '../types/music';

const DB_NAME = 'tara_note_recordings_db';
const DB_VERSION = 1;
const STORE_NAME = 'recordings';
const TOOLS_STATS_KEY = 'tara_note_tools_stats_v1';

export interface StoredRecording extends SavedRecordingMeta {
  blob: Blob;
}

export interface ToolTrainingStats {
  rhythmHighScore: number;
  rhythmSessions: number;
  rhythmLevel: number; // 1..4
  sightHighScore: number;
  sightSessions: number;
  sightLevel: number; // 1..4
  solfegeHighScore: number;
  solfegeSessions: number;
  lastUsedTool?: ToolId;
}

const DEFAULT_TOOL_STATS: ToolTrainingStats = {
  rhythmHighScore: 0,
  rhythmSessions: 0,
  rhythmLevel: 1,
  sightHighScore: 0,
  sightSessions: 0,
  sightLevel: 1,
  solfegeHighScore: 0,
  solfegeSessions: 0,
};

export function loadToolStats(): ToolTrainingStats {
  try {
    const raw = window.localStorage.getItem(TOOLS_STATS_KEY);
    if (!raw) return { ...DEFAULT_TOOL_STATS };
    const parsed = JSON.parse(raw) as Partial<ToolTrainingStats>;
    return {
      rhythmHighScore: Number(parsed.rhythmHighScore) || 0,
      rhythmSessions: Number(parsed.rhythmSessions) || 0,
      rhythmLevel: Math.min(4, Math.max(1, Number(parsed.rhythmLevel) || 1)),
      sightHighScore: Number(parsed.sightHighScore) || 0,
      sightSessions: Number(parsed.sightSessions) || 0,
      sightLevel: Math.min(4, Math.max(1, Number(parsed.sightLevel) || 1)),
      solfegeHighScore: Number(parsed.solfegeHighScore) || 0,
      solfegeSessions: Number(parsed.solfegeSessions) || 0,
      lastUsedTool: parsed.lastUsedTool,
    };
  } catch {
    return { ...DEFAULT_TOOL_STATS };
  }
}

export function saveToolStats(patch: Partial<ToolTrainingStats>): ToolTrainingStats {
  const next = { ...loadToolStats(), ...patch };
  try {
    window.localStorage.setItem(TOOLS_STATS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues cleanly
  }
  return next;
}

function openRecordingsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB پشتیبانی نمی‌شود'));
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
    req.onerror = () => reject(req.error || new Error('خطا در باز کردن حافظه ضبط صدا'));
  });
}

export async function saveRecordingEntry(record: StoredRecording): Promise<void> {
  const db = await openRecordingsDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('ذخیره فایل صوتی ناموفق بود'));
    };
  });
}

export async function listRecordingEntries(): Promise<StoredRecording[]> {
  try {
    const db = await openRecordingsDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        db.close();
        const rows = (req.result as StoredRecording[]) || [];
        rows.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
        resolve(rows);
      };
      req.onerror = () => {
        db.close();
        reject(req.error || new Error('خطا در خواندن فایل‌های ضبط‌شده'));
      };
    });
  } catch {
    return [];
  }
}

export async function deleteRecordingEntry(id: string): Promise<void> {
  const db = await openRecordingsDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('حذف ضبط ناموفق بود'));
    };
  });
}

export async function renameRecordingEntry(id: string, nextTitle: string): Promise<void> {
  const db = await openRecordingsDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result as StoredRecording | undefined;
      if (existing) {
        existing.title = nextTitle.trim() || existing.title;
        store.put(existing);
      }
    };
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('ویرایش نام ضبط ناموفق بود'));
    };
  });
}

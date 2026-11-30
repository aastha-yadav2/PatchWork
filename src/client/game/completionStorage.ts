import type { DailyCompletionRecord } from './circuitTypes';

const STORAGE_KEY = 'patchwork_daily_completion_v1';

// In-memory fallback in case localStorage is disabled or restricted in sandboxed iframes
const memoryStore = new Map<string, DailyCompletionRecord>();

function isLocalStorageAvailable(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const testKey = '__patchwork_test__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function getDailyCompletion(dateKey: string): DailyCompletionRecord | null {
  if (isLocalStorageAvailable()) {
    try {
      const raw = window.localStorage.getItem(`${STORAGE_KEY}_${dateKey}`);
      if (raw) {
        return JSON.parse(raw) as DailyCompletionRecord;
      }
    } catch {
      // fallback to memoryStore
    }
  }
  return memoryStore.get(dateKey) ?? null;
}

export function saveDailyCompletion(record: DailyCompletionRecord): void {
  memoryStore.set(record.dateKey, record);

  if (isLocalStorageAvailable()) {
    try {
      window.localStorage.setItem(
        `${STORAGE_KEY}_${record.dateKey}`,
        JSON.stringify(record)
      );
    } catch {
      // Silent catch for storage quota or privacy mode limits
    }
  }
}

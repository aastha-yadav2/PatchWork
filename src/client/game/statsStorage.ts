import { getUtcDateKey } from '../../shared/community';
import type { DailyCompletionRecord } from './circuitTypes';
import { getDailyCompletion } from './completionStorage';

export interface PersonalStats {
  version: 1;
  totalCompleted: number;
  totalRepairsContributed: number;
  currentStreak: number;
  longestStreak: number;
  lastCompletedDate: string | null;
  bestMoves: number | null;
  totalReceiversRestored: number;
  totalMovesUsed: number;
  averageMoves: number | null;
  completionHistory: Record<string, DailyCompletionRecord>;
}

const STATS_STORAGE_KEY = 'patchwork_stats_v1';

// In-memory fallback for test environments or private browsing
let memoryStats: PersonalStats | null = null;

function isLocalStorageAvailable(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const testKey = '__patchwork_stats_test__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Parses YYYY-MM-DD into a UTC timestamp at midnight.
 */
export function parseUtcDateKey(dateKey: string): number {
  const [year, month, day] = dateKey.split('-').map(Number);
  if (!year || !month || !day) return NaN;
  return Date.UTC(year, month - 1, day);
}

/**
 * Deterministically calculates active and longest streaks from an array of completed UTC date strings.
 */
export function calculateStreaks(
  completedDateKeys: string[],
  refDate: Date = new Date()
): { currentStreak: number; longestStreak: number } {
  if (completedDateKeys.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  // Deduplicate and filter valid dates
  const uniqueKeys = Array.from(
    new Set(completedDateKeys.filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)))
  );

  if (uniqueKeys.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  // Sort chronologically ascending
  const sortedTimestamps = uniqueKeys
    .map((k) => parseUtcDateKey(k))
    .filter((ts) => !isNaN(ts))
    .sort((a, b) => a - b);

  if (sortedTimestamps.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  const MS_PER_DAY = 86400000;

  // 1. Calculate longest streak across history
  let longestStreak = 1;
  let currentRun = 1;

  for (let i = 1; i < sortedTimestamps.length; i++) {
    const prev = sortedTimestamps[i - 1]!;
    const curr = sortedTimestamps[i]!;
    const diff = Math.round((curr - prev) / MS_PER_DAY);

    if (diff === 1) {
      currentRun += 1;
      if (currentRun > longestStreak) {
        longestStreak = currentRun;
      }
    } else if (diff > 1) {
      currentRun = 1;
    }
  }

  // 2. Calculate current active streak relative to refDate (UTC)
  const todayUtcTimestamp = Date.UTC(
    refDate.getUTCFullYear(),
    refDate.getUTCMonth(),
    refDate.getUTCDate()
  );
  const yesterdayUtcTimestamp = todayUtcTimestamp - MS_PER_DAY;

  const lastCompletedTimestamp = sortedTimestamps[sortedTimestamps.length - 1]!;

  let currentStreak = 0;

  // Streak is only alive if the last completion was today or yesterday
  if (
    lastCompletedTimestamp === todayUtcTimestamp ||
    lastCompletedTimestamp === yesterdayUtcTimestamp
  ) {
    currentStreak = 1;
    let expectedPrev = lastCompletedTimestamp - MS_PER_DAY;

    for (let i = sortedTimestamps.length - 2; i >= 0; i--) {
      const ts = sortedTimestamps[i]!;
      if (ts === expectedPrev) {
        currentStreak += 1;
        expectedPrev -= MS_PER_DAY;
      } else {
        break;
      }
    }
  }

  return {
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
  };
}

/**
 * Initializes empty personal statistics.
 */
function createDefaultStats(): PersonalStats {
  return {
    version: 1,
    totalCompleted: 0,
    totalRepairsContributed: 0,
    currentStreak: 0,
    longestStreak: 0,
    lastCompletedDate: null,
    bestMoves: null,
    totalReceiversRestored: 0,
    totalMovesUsed: 0,
    averageMoves: null,
    completionHistory: {},
  };
}

/**
 * Loads personal stats with automatic migration from existing completion storage.
 */
export function loadPersonalStats(refDate: Date = new Date()): PersonalStats {
  let stats: PersonalStats | null = null;

  if (isLocalStorageAvailable()) {
    try {
      const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
      if (raw) {
        stats = JSON.parse(raw) as PersonalStats;
      }
    } catch {
      // fallback
    }
  } else {
    stats = memoryStats;
  }

  if (!stats) {
    stats = createDefaultStats();
  }

  // Auto-discover today's record if it exists in completionStorage but not yet indexed in stats
  const todayKey = getUtcDateKey(refDate);
  const todayRecord = getDailyCompletion(todayKey);
  if (todayRecord && todayRecord.completed && !stats.completionHistory[todayKey]) {
    stats = recordPersonalCompletion(todayRecord, refDate);
  } else {
    // Re-verify streaks dynamically against refDate to handle midnight rollovers
    const completedDates = Object.keys(stats.completionHistory);
    const { currentStreak, longestStreak } = calculateStreaks(completedDates, refDate);
    stats.currentStreak = currentStreak;
    stats.longestStreak = Math.max(stats.longestStreak, longestStreak);
  }

  return stats;
}

/**
 * Saves personal stats to storage.
 */
export function savePersonalStats(stats: PersonalStats): void {
  memoryStats = stats;
  if (isLocalStorageAvailable()) {
    try {
      window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
    } catch {
      // quota limit
    }
  }
}

/**
 * Records a puzzle victory in personal stats.
 * Guarantees that replays of the same date do NOT duplicate completion counts or streaks.
 */
export function recordPersonalCompletion(
  record: DailyCompletionRecord,
  refDate: Date = new Date()
): PersonalStats {
  const stats = loadPersonalStats(refDate);
  const existing = stats.completionHistory[record.dateKey];

  if (existing) {
    // Replay / Move Optimization attempt:
    // Only update bestMoves and totalMovesUsed if improved; do NOT increment completion count!
    if (record.movesUsed < existing.movesUsed) {
      stats.totalMovesUsed += record.movesUsed - existing.movesUsed;
      stats.completionHistory[record.dateKey] = record;
      if (stats.bestMoves === null || record.movesUsed < stats.bestMoves) {
        stats.bestMoves = record.movesUsed;
      }
      if (stats.totalCompleted > 0) {
        stats.averageMoves = Math.round((stats.totalMovesUsed / stats.totalCompleted) * 10) / 10;
      }
      savePersonalStats(stats);
    }
    return stats;
  }

  // First unique completion for this date:
  stats.completionHistory[record.dateKey] = record;
  stats.totalCompleted += 1;
  stats.totalRepairsContributed += 1;
  stats.totalReceiversRestored += 3;
  stats.totalMovesUsed += record.movesUsed;
  stats.averageMoves = Math.round((stats.totalMovesUsed / stats.totalCompleted) * 10) / 10;
  stats.lastCompletedDate = record.dateKey;

  if (stats.bestMoves === null || record.movesUsed < stats.bestMoves) {
    stats.bestMoves = record.movesUsed;
  }

  // Recalculate streaks deterministically
  const completedDates = Object.keys(stats.completionHistory);
  const { currentStreak, longestStreak } = calculateStreaks(completedDates, refDate);
  stats.currentStreak = currentStreak;
  stats.longestStreak = Math.max(stats.longestStreak, longestStreak);

  savePersonalStats(stats);
  return stats;
}

import {
  CURATED_PUZZLE_METADATA,
  getUtcDateKey,
} from '../../shared/community';
import type { DailyCompletionRecord } from './circuitTypes';
import { getDailyCompletion } from './completionStorage';

export interface PersonalStats {
  version: 2;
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

const STATS_STORAGE_KEY_V2 = 'patchwork_stats_v2';
const STATS_STORAGE_KEY_V1 = 'patchwork_stats_v1';

// In-memory fallback for test environments or private browsing
let memoryStats: PersonalStats | null = null;

/**
 * Resets memory stats (used for unit test isolation)
 */
export function resetMemoryStats(): void {
  memoryStats = null;
}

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
  if (typeof dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return NaN;
  }
  const [year, month, day] = dateKey.split('-').map(Number);
  if (!year || !month || !day) return NaN;
  return Date.UTC(year, month - 1, day);
}

/**
 * Returns the verified receiver count for a completion record,
 * falling back to curated puzzle metadata or default 3 if unknown.
 */
export function getReceiversForRecord(record: DailyCompletionRecord): number {
  if (
    record.receiversRestored !== undefined &&
    typeof record.receiversRestored === 'number' &&
    record.receiversRestored > 0
  ) {
    return record.receiversRestored;
  }

  const puzzleMeta = CURATED_PUZZLE_METADATA.find((p) => p.id === record.puzzleId);
  if (puzzleMeta && puzzleMeta.receiverCount > 0) {
    return puzzleMeta.receiverCount;
  }

  return 3;
}

/**
 * Deterministically calculates active and longest streaks from an array of completed UTC date strings.
 */
export function calculateStreaks(
  completedDateKeys: string[],
  refDate: Date = new Date()
): { currentStreak: number; longestStreak: number } {
  if (!Array.isArray(completedDateKeys) || completedDateKeys.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  // Deduplicate and filter valid dates
  const uniqueKeys = Array.from(
    new Set(completedDateKeys.filter((k) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k)))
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
 * Recomputes all aggregate statistics dynamically from the completion history.
 * Ensures totalCompleted, receivers, best moves, and average moves cannot drift.
 */
export function recomputeStatsAggregates(
  stats: PersonalStats,
  refDate: Date = new Date()
): void {
  const records = Object.values(stats.completionHistory);
  stats.totalCompleted = records.length;

  // Calculate receivers accurately per puzzle definition
  stats.totalReceiversRestored = records.reduce(
    (sum, r) => sum + getReceiversForRecord(r),
    0
  );

  // Calculate confirmed community contributions (only genuine successful server submissions)
  stats.totalRepairsContributed = records.filter(
    (r) => r.communityContributed === true
  ).length;

  if (records.length > 0) {
    const movesList = records.map((r) => r.movesUsed);
    stats.bestMoves = Math.min(...movesList);
    stats.totalMovesUsed = movesList.reduce((sum, m) => sum + m, 0);
    stats.averageMoves =
      Math.round((stats.totalMovesUsed / stats.totalCompleted) * 10) / 10;

    // Latest completion date
    const sortedDates = Object.keys(stats.completionHistory).sort();
    stats.lastCompletedDate = sortedDates[sortedDates.length - 1] ?? null;
  } else {
    stats.bestMoves = null;
    stats.totalMovesUsed = 0;
    stats.averageMoves = null;
    stats.lastCompletedDate = null;
  }

  // Recalculate streaks
  const { currentStreak, longestStreak } = calculateStreaks(
    Object.keys(stats.completionHistory),
    refDate
  );
  stats.currentStreak = currentStreak;
  stats.longestStreak = Math.max(stats.longestStreak, longestStreak);
}

/**
 * Initializes empty personal statistics.
 */
export function createDefaultStats(): PersonalStats {
  return {
    version: 2,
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
 * Migrates v1 or unversioned statistics to v2 schema with accurate receivers and contribution flags.
 */
export function migrateStats(raw: unknown, refDate: Date = new Date()): PersonalStats {
  if (!raw || typeof raw !== 'object') {
    return createDefaultStats();
  }

  const obj = raw as Record<string, unknown>;
  const stats = createDefaultStats();

  if (obj.completionHistory && typeof obj.completionHistory === 'object') {
    const rawHistory = obj.completionHistory as Record<string, unknown>;
    for (const [key, value] of Object.entries(rawHistory)) {
      if (value && typeof value === 'object') {
        const r = value as Partial<DailyCompletionRecord>;
        if (typeof r.dateKey === 'string' && typeof r.movesUsed === 'number') {
          const validRecord: DailyCompletionRecord = {
            dateKey: r.dateKey,
            puzzleId: typeof r.puzzleId === 'string' ? r.puzzleId : `puzzle-${r.dateKey}`,
            completed: Boolean(r.completed),
            movesUsed: r.movesUsed,
            completedAt: typeof r.completedAt === 'string' ? r.completedAt : new Date().toISOString(),
            receiversRestored:
              typeof r.receiversRestored === 'number'
                ? r.receiversRestored
                : undefined,
            communityContributed: Boolean(r.communityContributed),
          };
          validRecord.receiversRestored = getReceiversForRecord(validRecord);
          stats.completionHistory[key] = validRecord;
        }
      }
    }
  }

  // If historical totalRepairsContributed was present in v1, retain it as confirmed flags
  if (
    typeof obj.totalRepairsContributed === 'number' &&
    obj.totalRepairsContributed > 0 &&
    stats.totalRepairsContributed === 0
  ) {
    const records = Object.values(stats.completionHistory);
    const limit = Math.min(obj.totalRepairsContributed, records.length);
    for (let i = 0; i < limit; i++) {
      if (records[i]) {
        records[i]!.communityContributed = true;
      }
    }
  }

  recomputeStatsAggregates(stats, refDate);
  return stats;
}

/**
 * Applies a completion record to an already-loaded PersonalStats object
 * without re-entering loadPersonalStats.
 */
function applyCompletionRecord(
  stats: PersonalStats,
  record: DailyCompletionRecord,
  refDate: Date
): PersonalStats {
  const existing = stats.completionHistory[record.dateKey];
  const actualReceivers = getReceiversForRecord(record);

  if (existing) {
    // Replay / Move Optimization attempt:
    // Only update if moves are strictly better than existing
    if (record.movesUsed < existing.movesUsed) {
      existing.movesUsed = record.movesUsed;
      existing.completedAt = record.completedAt;
    }
    // Ensure receiversRestored is set accurately
    if (!existing.receiversRestored) {
      existing.receiversRestored = actualReceivers;
    }
    recomputeStatsAggregates(stats, refDate);
    return stats;
  }

  // First unique completion for this date:
  stats.completionHistory[record.dateKey] = {
    ...record,
    receiversRestored: actualReceivers,
    communityContributed: Boolean(record.communityContributed),
  };

  recomputeStatsAggregates(stats, refDate);
  return stats;
}

/**
 * Loads personal stats with automatic migration from v1 storage and completion storage.
 */
export function loadPersonalStats(refDate: Date = new Date()): PersonalStats {
  let stats: PersonalStats | null = null;

  if (isLocalStorageAvailable()) {
    try {
      // 1. Check v2 storage
      const rawV2 = window.localStorage.getItem(STATS_STORAGE_KEY_V2);
      if (rawV2) {
        const parsed = JSON.parse(rawV2);
        stats = migrateStats(parsed, refDate);
      } else {
        // 2. Check v1 storage
        const rawV1 = window.localStorage.getItem(STATS_STORAGE_KEY_V1);
        if (rawV1) {
          const parsedV1 = JSON.parse(rawV1);
          stats = migrateStats(parsedV1, refDate);
          savePersonalStats(stats);
        }
      }
    } catch {
      // Handle corrupted storage safely
      stats = createDefaultStats();
    }
  } else {
    stats = memoryStats ? migrateStats(memoryStats, refDate) : createDefaultStats();
  }

  if (!stats) {
    stats = createDefaultStats();
  }

  // Auto-discover today's record if it exists in completionStorage but not yet indexed in stats
  const todayKey = getUtcDateKey(refDate);
  const todayRecord = getDailyCompletion(todayKey);
  if (todayRecord && todayRecord.completed && !stats.completionHistory[todayKey]) {
    stats = applyCompletionRecord(stats, todayRecord, refDate);
    savePersonalStats(stats);
  } else {
    recomputeStatsAggregates(stats, refDate);
  }

  return stats;
}

/**
 * Saves personal stats to v2 storage.
 */
export function savePersonalStats(stats: PersonalStats): void {
  memoryStats = stats;
  if (isLocalStorageAvailable()) {
    try {
      window.localStorage.setItem(STATS_STORAGE_KEY_V2, JSON.stringify(stats));
    } catch {
      // storage quota limit
    }
  }
}

/**
 * Records a puzzle victory in personal stats.
 * Guarantees that:
 * 1. Replays of the same date do NOT duplicate completion counts or streaks.
 * 2. Better moves replace the existing daily record.
 * 3. Worse replays never degrade the daily record.
 * 4. Receivers restored matches the actual puzzle receiver count.
 * 5. Community contributions are NOT incremented here (only confirmed server responses do so).
 */
export function recordPersonalCompletion(
  record: DailyCompletionRecord,
  refDate: Date = new Date()
): PersonalStats {
  const stats = loadPersonalStats(refDate);
  applyCompletionRecord(stats, record, refDate);
  savePersonalStats(stats);
  return stats;
}

/**
 * Confirms a successful community restoration contribution for a specific dateKey.
 * Only increments totalRepairsContributed when Redis explicitly acknowledges a genuine new contribution.
 */
export function recordConfirmedCommunityContribution(
  dateKey: string,
  refDate: Date = new Date()
): PersonalStats {
  const stats = loadPersonalStats(refDate);
  const record = stats.completionHistory[dateKey];

  if (record && !record.communityContributed) {
    record.communityContributed = true;
    recomputeStatsAggregates(stats, refDate);
    savePersonalStats(stats);
  }

  return stats;
}

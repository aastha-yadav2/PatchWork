import type { PuzzleConfig } from './circuitTypes';
import { CURATED_PUZZLE_POOL } from './puzzlePool';
import { getUtcDateKey } from '../../shared/community';

export { getUtcDateKey };

/**
 * Anchor date for cycle calculation: January 1, 2026 (00:00:00 UTC).
 */
export const ANCHOR_EPOCH_UTC_MS = Date.UTC(2026, 0, 1);
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Calculates the sequential day cycle number since the anchor epoch (1-indexed).
 */
export function getCycleNumber(date: Date = new Date()): number {
  const currentUtcDay = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  );
  const diffDays = Math.floor((currentUtcDay - ANCHOR_EPOCH_UTC_MS) / MS_PER_DAY);
  return Math.max(1, diffDays + 1);
}

/**
 * Deterministically maps a date to an index within the curated puzzle pool.
 * Cycles smoothly through the pool day-by-day.
 */
export function getDailyPuzzleIndex(
  date: Date = new Date(),
  poolLength: number = CURATED_PUZZLE_POOL.length
): number {
  if (poolLength <= 0) return 0;
  const cycle = getCycleNumber(date);
  return ((cycle - 1) % poolLength + poolLength) % poolLength;
}

/**
 * Retrieves the official daily puzzle configuration for the given date.
 */
export function getDailyPuzzle(
  date: Date = new Date(),
  pool: PuzzleConfig[] = CURATED_PUZZLE_POOL
): PuzzleConfig {
  const index = getDailyPuzzleIndex(date, pool.length);
  const puzzle = pool[index];
  if (!puzzle) {
    throw new Error(`No puzzle available for index ${index}`);
  }
  return puzzle;
}

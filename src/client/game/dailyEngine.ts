import type { PuzzleConfig } from './circuitTypes';
import { CURATED_PUZZLE_POOL } from './puzzlePool';
import {
  ANCHOR_EPOCH_UTC_MS,
  getCycleNumber,
  getDailyPuzzleIndex,
  getExpectedPuzzleForDate,
  getUtcDateKey,
} from '../../shared/community';

export {
  ANCHOR_EPOCH_UTC_MS,
  getCycleNumber,
  getDailyPuzzleIndex,
  getExpectedPuzzleForDate,
  getUtcDateKey,
};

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

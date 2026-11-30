import type { PuzzleConfig, TileData } from './circuitTypes';
import { calculateRotatedMask } from './circuitLogic';
import { getDailyPuzzle } from './dailyEngine';

/**
 * Default daily puzzle resolved dynamically for today's date.
 */
export const DAILY_PUZZLE: PuzzleConfig = getDailyPuzzle();

/**
 * Initializes a mutable TileData array from any puzzle configuration.
 */
export function initializePuzzle(puzzle: PuzzleConfig): TileData[] {
  return puzzle.tiles.map((t) => {
    const rot = t.initialRotation ?? 0;
    const currentMask = calculateRotatedMask(t.baseMask, rot);
    return {
      id: `tile-${t.row}-${t.col}`,
      type: t.type,
      row: t.row,
      col: t.col,
      baseMask: t.baseMask,
      rotation: rot,
      currentMask,
      isRotatable: t.isRotatable ?? false,
      ...(t.label ? { label: t.label } : {}),
    };
  });
}

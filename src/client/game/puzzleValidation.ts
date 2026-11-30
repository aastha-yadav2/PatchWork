import { simulateCircuit } from './circuitLogic';
import type { PuzzleConfig } from './circuitTypes';
import { initializePuzzle } from './puzzleData';

export interface ValidationReport {
  isValid: boolean;
  errors: string[];
}

/**
 * Validates a puzzle configuration against core PATCHWORK constraints at development/test time.
 */
export function validatePuzzleConfig(puzzle: PuzzleConfig): ValidationReport {
  const errors: string[] = [];

  if (!puzzle.id || !puzzle.sector) {
    errors.push('Puzzle missing id or sector string.');
  }

  if (puzzle.gridSize !== 5) {
    errors.push(`Expected 5x5 board, got ${puzzle.gridSize}x${puzzle.gridSize}`);
  }

  const initialTiles = initializePuzzle(puzzle);

  // 1. Check power source
  const powerTiles = initialTiles.filter((t) => t.type === 'power');
  if (powerTiles.length !== 1) {
    errors.push(`Puzzle must have exactly 1 power source, found ${powerTiles.length}`);
  } else if (powerTiles[0]?.isRotatable) {
    errors.push('Power source tile must not be rotatable.');
  }

  // 2. Check receivers
  const receiverTiles = initialTiles.filter((t) => t.type === 'receiver');
  if (receiverTiles.length < 1) {
    errors.push('Puzzle must contain at least 1 receiver node.');
  }
  for (const rx of receiverTiles) {
    if (rx.isRotatable) {
      errors.push(`Receiver tile ${rx.id} must not be rotatable.`);
    }
  }

  // 3. Check blocked tiles
  const blockedTiles = initialTiles.filter((t) => t.type === 'blocked');
  for (const blk of blockedTiles) {
    if (blk.isRotatable) {
      errors.push(`Blocked tile ${blk.id} must not be rotatable.`);
    }
  }

  // 4. Initial board must not start already solved
  const initialSim = simulateCircuit(initialTiles, puzzle.gridSize);
  if (initialSim.isAllPowered) {
    errors.push('Initial board state is already solved.');
  }

  // 5. Test whether a winning configuration exists (alignment to target 0°)
  const solvedTiles = initialTiles.map((t) => {
    if (t.isRotatable) {
      return { ...t, rotation: 0, currentMask: t.baseMask };
    }
    return t;
  });
  const solvedSim = simulateCircuit(solvedTiles, puzzle.gridSize);
  if (!solvedSim.isAllPowered) {
    errors.push(
      `Solved state at 0° does not power all receivers (powered ${solvedSim.poweredReceivers}/${solvedSim.totalReceivers})`
    );
  }

  // 6. Move budget check
  if (puzzle.solutionMoves && puzzle.moveLimit < puzzle.solutionMoves) {
    errors.push(
      `Move limit (${puzzle.moveLimit}) is strictly less than verified solution moves (${puzzle.solutionMoves})`
    );
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

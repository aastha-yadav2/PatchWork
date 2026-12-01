import { calculateRotatedMask, simulateCircuit } from './circuitLogic';
import type { PuzzleConfig, TileData } from './circuitTypes';
import { initializePuzzle } from './puzzleData';

export type PuzzleLifecyclePhase = 'loading' | 'playing' | 'won' | 'lost' | 'error';

export interface PuzzleLifecycleState {
  phase: PuzzleLifecyclePhase;
  puzzle: PuzzleConfig | null;
  dateKey: string;
  tiles: TileData[];
  movesUsed: number;
  isCompletedToday: boolean;
  errorMessage: string | null;
  winEventSeq: number;
}

export type PuzzleLifecycleAction =
  | { type: 'INIT_START'; dateKey: string }
  | {
      type: 'PUZZLE_READY';
      puzzle: PuzzleConfig | null | undefined;
      dateKey: string;
      isCompletedToday: boolean;
    }
  | { type: 'PUZZLE_FAILED'; errorMessage: string }
  | { type: 'ROTATE_TILE'; tileId: string }
  | { type: 'RESET_PUZZLE' }
  | { type: 'RETRY_LOAD'; dateKey: string };

/**
 * Validates that a puzzle config has complete, renderable grid data before entering gameplay.
 */
export function isRenderablePuzzle(
  puzzle: PuzzleConfig | null | undefined
): puzzle is PuzzleConfig {
  if (!puzzle || !puzzle.id || !Array.isArray(puzzle.tiles)) {
    return false;
  }
  const expectedCount = puzzle.gridSize * puzzle.gridSize;
  if (puzzle.gridSize <= 0 || puzzle.tiles.length !== expectedCount) {
    return false;
  }
  const hasPower = puzzle.tiles.some((t) => t.type === 'power');
  const hasReceiver = puzzle.tiles.some((t) => t.type === 'receiver');
  return hasPower && hasReceiver;
}

/**
 * Creates the initial lifecycle state synchronously when puzzle data is available,
 * or enters 'loading' / 'error' cleanly without ever exposing an empty board.
 */
export function createInitialLifecycleState(params: {
  puzzle?: PuzzleConfig | null | undefined;
  dateKey: string;
  isCompletedToday: boolean;
  errorMessage?: string | null | undefined;
}): PuzzleLifecycleState {
  const { puzzle, dateKey, isCompletedToday, errorMessage } = params;

  if (errorMessage) {
    return {
      phase: 'error',
      puzzle: null,
      dateKey,
      tiles: [],
      movesUsed: 0,
      isCompletedToday,
      errorMessage,
      winEventSeq: 0,
    };
  }

  if (puzzle === undefined || puzzle === null) {
    return {
      phase: 'loading',
      puzzle: null,
      dateKey,
      tiles: [],
      movesUsed: 0,
      isCompletedToday,
      errorMessage: null,
      winEventSeq: 0,
    };
  }

  if (!isRenderablePuzzle(puzzle)) {
    return {
      phase: 'error',
      puzzle: null,
      dateKey,
      tiles: [],
      movesUsed: 0,
      isCompletedToday,
      errorMessage: 'Sector grid configuration is incomplete or invalid.',
      winEventSeq: 0,
    };
  }

  try {
    return {
      phase: 'playing',
      puzzle,
      dateKey,
      tiles: initializePuzzle(puzzle),
      movesUsed: 0,
      isCompletedToday,
      errorMessage: null,
      winEventSeq: 0,
    };
  } catch (err) {
    return {
      phase: 'error',
      puzzle: null,
      dateKey,
      tiles: [],
      movesUsed: 0,
      isCompletedToday,
      errorMessage:
        err instanceof Error ? err.message : 'Unable to initialize sector grid.',
      winEventSeq: 0,
    };
  }
}

/**
 * Predictable, race-safe state machine for PATCHWORK puzzle lifecycle:
 * loading -> playing -> won | lost (or error -> loading via retry).
 */
export function puzzleLifecycleReducer(
  state: PuzzleLifecycleState,
  action: PuzzleLifecycleAction
): PuzzleLifecycleState {
  switch (action.type) {
    case 'INIT_START': {
      // Never discard an active or completed board on redundant init calls for the same date
      if (
        (state.phase === 'playing' || state.phase === 'won' || state.phase === 'lost') &&
        state.dateKey === action.dateKey &&
        state.puzzle !== null
      ) {
        return state;
      }
      return {
        ...state,
        phase: 'loading',
        dateKey: action.dateKey,
        errorMessage: null,
      };
    }

    case 'PUZZLE_READY': {
      if (!action.puzzle) {
        // Ignore empty payload if we already have an active board
        if (state.phase === 'playing' || state.phase === 'won' || state.phase === 'lost') {
          return state;
        }
        return {
          ...state,
          phase: 'loading',
          dateKey: action.dateKey,
        };
      }

      if (!isRenderablePuzzle(action.puzzle)) {
        if (state.phase === 'playing' || state.phase === 'won' || state.phase === 'lost') {
          return state;
        }
        return {
          ...state,
          phase: 'error',
          puzzle: null,
          tiles: [],
          dateKey: action.dateKey,
          errorMessage: 'Sector grid configuration is incomplete or invalid.',
        };
      }

      // Preserve active/completed board if the same daily puzzle is already loaded
      if (
        (state.phase === 'playing' || state.phase === 'won' || state.phase === 'lost') &&
        state.puzzle?.id === action.puzzle.id &&
        state.dateKey === action.dateKey
      ) {
        return state;
      }

      try {
        return {
          phase: 'playing',
          puzzle: action.puzzle,
          dateKey: action.dateKey,
          tiles: initializePuzzle(action.puzzle),
          movesUsed: 0,
          isCompletedToday: action.isCompletedToday,
          errorMessage: null,
          winEventSeq: state.winEventSeq,
        };
      } catch (err) {
        return {
          ...state,
          phase: 'error',
          puzzle: null,
          tiles: [],
          dateKey: action.dateKey,
          errorMessage:
            err instanceof Error ? err.message : 'Unable to initialize sector grid.',
        };
      }
    }

    case 'PUZZLE_FAILED': {
      // Never allow a late async error to wipe an already-active or completed board
      if (state.phase === 'playing' || state.phase === 'won' || state.phase === 'lost') {
        return state;
      }
      return {
        ...state,
        phase: 'error',
        puzzle: null,
        tiles: [],
        errorMessage: action.errorMessage || 'Unable to initialize sector grid.',
      };
    }

    case 'ROTATE_TILE': {
      if (state.phase !== 'playing' || !state.puzzle) {
        return state;
      }

      const tileIndex = state.tiles.findIndex((t) => t.id === action.tileId);
      if (tileIndex === -1) return state;

      const targetTile = state.tiles[tileIndex];
      if (!targetTile || !targetTile.isRotatable) return state;

      const newRotation = (targetTile.rotation + 90) % 360;
      const newMask = calculateRotatedMask(targetTile.baseMask, newRotation);

      const nextTiles = [...state.tiles];
      nextTiles[tileIndex] = {
        ...targetTile,
        rotation: newRotation,
        currentMask: newMask,
      };

      const nextMovesUsed = state.movesUsed + 1;
      const nextSim = simulateCircuit(nextTiles, state.puzzle.gridSize);

      if (nextSim.isAllPowered) {
        return {
          ...state,
          tiles: nextTiles,
          movesUsed: nextMovesUsed,
          phase: 'won',
          isCompletedToday: true,
          winEventSeq: state.winEventSeq + 1,
        };
      }

      if (nextMovesUsed >= state.puzzle.moveLimit) {
        return {
          ...state,
          tiles: nextTiles,
          movesUsed: nextMovesUsed,
          phase: 'lost',
        };
      }

      return {
        ...state,
        tiles: nextTiles,
        movesUsed: nextMovesUsed,
      };
    }

    case 'RESET_PUZZLE': {
      if (!state.puzzle || state.phase === 'loading' || state.phase === 'error') {
        return state;
      }
      return {
        ...state,
        phase: 'playing',
        tiles: initializePuzzle(state.puzzle),
        movesUsed: 0,
      };
    }

    case 'RETRY_LOAD': {
      if (state.phase === 'playing' || state.phase === 'won' || state.phase === 'lost') {
        return state;
      }
      return {
        ...state,
        phase: 'loading',
        dateKey: action.dateKey,
        errorMessage: null,
      };
    }
  }
}

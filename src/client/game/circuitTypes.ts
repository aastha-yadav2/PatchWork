export const Direction = {
  N: 1, // North / Up
  E: 2, // East / Right
  S: 4, // South / Down
  W: 8, // West / Left
} as const;

export type DirectionKey = keyof typeof Direction;
export type DirectionMask = (typeof Direction)[DirectionKey];

export const OPPOSITE_DIRECTION: Record<number, number> = {
  [Direction.N]: Direction.S,
  [Direction.E]: Direction.W,
  [Direction.S]: Direction.N,
  [Direction.W]: Direction.E,
};

export const DIRECTION_DELTAS: Record<number, { r: number; c: number }> = {
  [Direction.N]: { r: -1, c: 0 },
  [Direction.E]: { r: 0, c: 1 },
  [Direction.S]: { r: 1, c: 0 },
  [Direction.W]: { r: 0, c: -1 },
};

export type TileType = 'power' | 'receiver' | 'wire' | 'blocked' | 'empty';

export type Difficulty = 'EASY' | 'NORMAL' | 'HARD';

export interface TileData {
  id: string;
  type: TileType;
  row: number;
  col: number;
  baseMask: number;
  rotation: number; // 0, 90, 180, 270
  currentMask: number;
  isRotatable: boolean;
  label?: string;
}

export interface SimulationResult {
  poweredTileIds: Set<string>;
  activePorts: Map<string, number>;
  poweredReceivers: number;
  totalReceivers: number;
  isAllPowered: boolean;
  powerSourceId: string | null;
}

export interface PuzzleTileConfig {
  row: number;
  col: number;
  type: TileType;
  baseMask: number;
  initialRotation?: number; // 0, 90, 180, 270
  isRotatable?: boolean;
  label?: string;
}

export interface PuzzleConfig {
  id: string;
  name: string;
  sector: string;
  difficulty: Difficulty;
  moveLimit: number;
  gridSize: number;
  tiles: PuzzleTileConfig[];
  solutionMoves?: number;
  solutionSteps?: Array<{ id: string; targetDeg: number }>;
}

export type GameStatus = 'playing' | 'won' | 'lost';

export interface DailyCompletionRecord {
  dateKey: string;
  puzzleId: string;
  completed: boolean;
  movesUsed: number;
  completedAt: string;
  receiversRestored?: number | undefined;
  communityContributed?: boolean | undefined;
}

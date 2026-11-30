import { Direction } from './circuitTypes';
import type { PuzzleConfig } from './circuitTypes';

const { N, E, S, W } = Direction;

export const CURATED_PUZZLE_POOL: PuzzleConfig[] = [
  // Puzzle 0: Sector 084 (NORMAL) - The Routing Ring
  {
    id: 'sector-084',
    name: "TODAY'S REPAIR",
    sector: 'SECTOR // 084',
    difficulty: 'NORMAL',
    moveLimit: 24,
    gridSize: 5,
    solutionMoves: 8,
    tiles: [
      { row: 0, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 0, col: 1, type: 'wire', baseMask: E | S, initialRotation: 90, isRotatable: true },
      { row: 0, col: 2, type: 'receiver', baseMask: S, isRotatable: false, label: 'RX-1' },
      { row: 0, col: 3, type: 'wire', baseMask: W | S, initialRotation: 180, isRotatable: true },
      { row: 0, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },

      { row: 1, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 1, col: 1, type: 'wire', baseMask: S | E, initialRotation: 270, isRotatable: true },
      { row: 1, col: 2, type: 'wire', baseMask: W | N | E, initialRotation: 90, isRotatable: true },
      { row: 1, col: 3, type: 'wire', baseMask: W | S, initialRotation: 180, isRotatable: true },
      { row: 1, col: 4, type: 'wire', baseMask: N | S, initialRotation: 90, isRotatable: true },

      { row: 2, col: 0, type: 'power', baseMask: E, isRotatable: false, label: 'PWR-01' },
      { row: 2, col: 1, type: 'wire', baseMask: W | N | S, initialRotation: 90, isRotatable: true },
      { row: 2, col: 2, type: 'wire', baseMask: E | W, initialRotation: 90, isRotatable: true },
      { row: 2, col: 3, type: 'wire', baseMask: N | E | S, initialRotation: 180, isRotatable: true },
      { row: 2, col: 4, type: 'receiver', baseMask: W, isRotatable: false, label: 'RX-2' },

      { row: 3, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 3, col: 1, type: 'wire', baseMask: N | E, initialRotation: 90, isRotatable: true },
      { row: 3, col: 2, type: 'wire', baseMask: W | S | E, initialRotation: 270, isRotatable: true },
      { row: 3, col: 3, type: 'wire', baseMask: N | W, initialRotation: 90, isRotatable: true },
      { row: 3, col: 4, type: 'wire', baseMask: N | S, initialRotation: 90, isRotatable: true },

      { row: 4, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 4, col: 1, type: 'wire', baseMask: N | E, initialRotation: 180, isRotatable: true },
      { row: 4, col: 2, type: 'receiver', baseMask: N, isRotatable: false, label: 'RX-3' },
      { row: 4, col: 3, type: 'wire', baseMask: N | W, initialRotation: 270, isRotatable: true },
      { row: 4, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },
    ],
  },

  // Puzzle 1: Sector 012 (EASY) - Dual Terminal Conduit
  {
    id: 'sector-012',
    name: 'DUAL CONDUIT',
    sector: 'SECTOR // 012',
    difficulty: 'EASY',
    moveLimit: 16,
    gridSize: 5,
    solutionMoves: 6,
    tiles: [
      { row: 0, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 0, col: 1, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 0, col: 2, type: 'receiver', baseMask: S, isRotatable: false, label: 'RX-1' },
      { row: 0, col: 3, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 0, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },

      { row: 1, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 1, col: 1, type: 'wire', baseMask: S | E, initialRotation: 90, isRotatable: true },
      { row: 1, col: 2, type: 'wire', baseMask: W | N, initialRotation: 180, isRotatable: true },
      { row: 1, col: 3, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 1, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },

      { row: 2, col: 0, type: 'power', baseMask: E, isRotatable: false, label: 'PWR-01' },
      { row: 2, col: 1, type: 'wire', baseMask: W | N | S, initialRotation: 0, isRotatable: true },
      { row: 2, col: 2, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 2, col: 3, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 2, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },

      { row: 3, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 3, col: 1, type: 'wire', baseMask: N | E, initialRotation: 0, isRotatable: true },
      { row: 3, col: 2, type: 'wire', baseMask: W | S, initialRotation: 270, isRotatable: true },
      { row: 3, col: 3, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 3, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },

      { row: 4, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 4, col: 1, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 4, col: 2, type: 'receiver', baseMask: N, isRotatable: false, label: 'RX-2' },
      { row: 4, col: 3, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 4, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },
    ],
  },

  // Puzzle 2: Sector 067 (EASY) - Delta Tri-Terminal
  {
    id: 'sector-067',
    name: 'TRI-TERMINAL ARRAY',
    sector: 'SECTOR // 067',
    difficulty: 'EASY',
    moveLimit: 18,
    gridSize: 5,
    solutionMoves: 7,
    tiles: [
      { row: 0, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 0, col: 1, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 0, col: 2, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 0, col: 3, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 0, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },

      { row: 1, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 1, col: 1, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 1, col: 2, type: 'wire', baseMask: S | E, initialRotation: 90, isRotatable: true },
      { row: 1, col: 3, type: 'wire', baseMask: W | E, initialRotation: 90, isRotatable: true },
      { row: 1, col: 4, type: 'receiver', baseMask: W, isRotatable: false, label: 'RX-1' },

      { row: 2, col: 0, type: 'power', baseMask: E, isRotatable: false, label: 'PWR-01' },
      { row: 2, col: 1, type: 'wire', baseMask: W | E, initialRotation: 90, isRotatable: true },
      { row: 2, col: 2, type: 'wire', baseMask: W | N | S | E, initialRotation: 0, isRotatable: true },
      { row: 2, col: 3, type: 'wire', baseMask: W | E, initialRotation: 0, isRotatable: true },
      { row: 2, col: 4, type: 'receiver', baseMask: W, isRotatable: false, label: 'RX-2' },

      { row: 3, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 3, col: 1, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 3, col: 2, type: 'wire', baseMask: N | E, initialRotation: 180, isRotatable: true },
      { row: 3, col: 3, type: 'wire', baseMask: W | E, initialRotation: 0, isRotatable: true },
      { row: 3, col: 4, type: 'receiver', baseMask: W, isRotatable: false, label: 'RX-3' },

      { row: 4, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 4, col: 1, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 4, col: 2, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 4, col: 3, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 4, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },
    ],
  },

  // Puzzle 3: Sector 145 (NORMAL) - Serpentine Bus
  {
    id: 'sector-145',
    name: 'SERPENTINE BUS',
    sector: 'SECTOR // 145',
    difficulty: 'NORMAL',
    moveLimit: 24,
    gridSize: 5,
    solutionMoves: 9,
    tiles: [
      { row: 0, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 0, col: 1, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 0, col: 2, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 0, col: 3, type: 'receiver', baseMask: S, isRotatable: false, label: 'RX-1' },
      { row: 0, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },

      { row: 1, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 1, col: 1, type: 'wire', baseMask: S | E, initialRotation: 90, isRotatable: true },
      { row: 1, col: 2, type: 'wire', baseMask: W | E, initialRotation: 90, isRotatable: true },
      { row: 1, col: 3, type: 'wire', baseMask: W | N, initialRotation: 180, isRotatable: true },
      { row: 1, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },

      { row: 2, col: 0, type: 'power', baseMask: E, isRotatable: false, label: 'PWR-01' },
      { row: 2, col: 1, type: 'wire', baseMask: W | N | S, initialRotation: 270, isRotatable: true },
      { row: 2, col: 2, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 2, col: 3, type: 'wire', baseMask: N | S | E, initialRotation: 180, isRotatable: true },
      { row: 2, col: 4, type: 'receiver', baseMask: W, isRotatable: false, label: 'RX-2' },

      { row: 3, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 3, col: 1, type: 'wire', baseMask: N | E, initialRotation: 0, isRotatable: true },
      { row: 3, col: 2, type: 'wire', baseMask: W | E, initialRotation: 0, isRotatable: true },
      { row: 3, col: 3, type: 'wire', baseMask: W | N | S, initialRotation: 0, isRotatable: true },
      { row: 3, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },

      { row: 4, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 4, col: 1, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 4, col: 2, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 4, col: 3, type: 'receiver', baseMask: N, isRotatable: false, label: 'RX-3' },
      { row: 4, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },
    ],
  },

  // Puzzle 4: Sector 219 (HARD) - High-Voltage Perimeter
  {
    id: 'sector-219',
    name: 'HIGH-VOLTAGE PERIMETER',
    sector: 'SECTOR // 219',
    difficulty: 'HARD',
    moveLimit: 28,
    gridSize: 5,
    solutionMoves: 13,
    tiles: [
      { row: 0, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 0, col: 1, type: 'wire', baseMask: S | E, initialRotation: 90, isRotatable: true },
      { row: 0, col: 2, type: 'wire', baseMask: W | E, initialRotation: 90, isRotatable: true },
      { row: 0, col: 3, type: 'wire', baseMask: W | E, initialRotation: 90, isRotatable: true },
      { row: 0, col: 4, type: 'receiver', baseMask: W, isRotatable: false, label: 'RX-1' },

      { row: 1, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 1, col: 1, type: 'wire', baseMask: N | S, initialRotation: 90, isRotatable: true },
      { row: 1, col: 2, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 1, col: 3, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 1, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },

      { row: 2, col: 0, type: 'power', baseMask: E, isRotatable: false, label: 'PWR-01' },
      { row: 2, col: 1, type: 'wire', baseMask: W | N | S | E, initialRotation: 90, isRotatable: true },
      { row: 2, col: 2, type: 'wire', baseMask: W | E, initialRotation: 90, isRotatable: true },
      { row: 2, col: 3, type: 'wire', baseMask: W | E, initialRotation: 0, isRotatable: true },
      { row: 2, col: 4, type: 'receiver', baseMask: W, isRotatable: false, label: 'RX-2' },

      { row: 3, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 3, col: 1, type: 'wire', baseMask: N | S, initialRotation: 90, isRotatable: true },
      { row: 3, col: 2, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 3, col: 3, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 3, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },

      { row: 4, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 4, col: 1, type: 'wire', baseMask: N | E, initialRotation: 90, isRotatable: true },
      { row: 4, col: 2, type: 'wire', baseMask: W | E, initialRotation: 90, isRotatable: true },
      { row: 4, col: 3, type: 'wire', baseMask: W | E, initialRotation: 0, isRotatable: true },
      { row: 4, col: 4, type: 'receiver', baseMask: W, isRotatable: false, label: 'RX-3' },
    ],
  },
];

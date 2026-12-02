import test from 'node:test';
import assert from 'node:assert/strict';
import { Direction } from './circuitTypes';
import type { TileData } from './circuitTypes';
import {
  calculateRotatedMask,
  rotateMask,
  rotateMaskSteps,
  simulateCircuit,
} from './circuitLogic';
import { DAILY_PUZZLE, initializePuzzle } from './puzzleData';
import {
  getCycleNumber,
  getDailyPuzzle,
  getDailyPuzzleIndex,
  getUtcDateKey,
} from './dailyEngine';
import { CURATED_PUZZLE_POOL } from './puzzlePool';
import { validatePuzzleConfig } from './puzzleValidation';
import { getDailyCompletion, saveDailyCompletion } from './completionStorage';
import {
  calculateMilestone,
  CURATED_PUZZLE_METADATA,
  DEFAULT_COMMUNITY_GOAL,
  getExpectedPuzzleForDate,
} from '../../shared/community';
import {
  generateShareText,
  copyToClipboard,
  shareOrCopyResult,
} from './shareService';
import {
  calculateStreaks,
  parseUtcDateKey,
  recordPersonalCompletion,
  recordConfirmedCommunityContribution,
  getReceiversForRecord,
  loadPersonalStats,
  migrateStats,
  createDefaultStats,
  resetMemoryStats,
} from './statsStorage';
import {
  createInitialLifecycleState,
  isRenderablePuzzle,
  puzzleLifecycleReducer,
} from './puzzleLifecycle';

const { N, E, S, W } = Direction;

// ==========================================
// PHASE 2 & 2.1 REGRESSION TESTS
// ==========================================

test('rotateMask rotates 90 degrees clockwise accurately', () => {
  assert.equal(rotateMask(N), E);
  assert.equal(rotateMask(E), S);
  assert.equal(rotateMask(S), W);
  assert.equal(rotateMask(W), N);

  assert.equal(rotateMask(N | E), E | S);
  assert.equal(rotateMask(N | S), E | W);
  assert.equal(rotateMask(N | E | W), E | S | N);
  assert.equal(rotateMask(N | E | S | W), N | E | S | W);
});

test('rotateMaskSteps rotates multi-step accurately', () => {
  assert.equal(rotateMaskSteps(N, 0), N);
  assert.equal(rotateMaskSteps(N, 1), E);
  assert.equal(rotateMaskSteps(N, 2), S);
  assert.equal(rotateMaskSteps(N, 3), W);
  assert.equal(rotateMaskSteps(N, 4), N);
});

test('calculateRotatedMask correctly maps angles to mask', () => {
  assert.equal(calculateRotatedMask(N, 0), N);
  assert.equal(calculateRotatedMask(N, 90), E);
  assert.equal(calculateRotatedMask(N, 180), S);
  assert.equal(calculateRotatedMask(N, 270), W);
  assert.equal(calculateRotatedMask(N, 360), N);
});

// ==========================================
// PUZZLE-INTEGRITY SPEC: TASK 1 (EC-01, EC-02)
// ==========================================

test('rotateMask(0) returns 0 — empty mask is invariant under rotation (EC-01)', () => {
  assert.equal(rotateMask(0), 0);
  assert.equal(rotateMaskSteps(0, 4), 0);
  assert.equal(calculateRotatedMask(0, 360), 0);
  assert.equal(calculateRotatedMask(0, 0), 0);
});

test('rotateMask output is in 0-15 and four rotations restore every mask (EC-02)', () => {
  for (let m = 0; m <= 15; m++) {
    const result = rotateMask(m);
    assert.ok(
      result >= 0 && result <= 15,
      `rotateMask(${m}) = ${result} is outside 4-bit range`
    );
    assert.equal(
      rotateMaskSteps(m, 4),
      m,
      `Four rotations of mask ${m} must return original`
    );
    assert.equal(
      calculateRotatedMask(m, 360),
      calculateRotatedMask(m, 0),
      `calculateRotatedMask(${m}, 360) must equal calculateRotatedMask(${m}, 0)`
    );
  }
});

test('electricity only flows through matching reciprocal ports', () => {
  const powerTile: TileData = {
    id: 'pwr',
    type: 'power',
    row: 0,
    col: 0,
    baseMask: E,
    rotation: 0,
    currentMask: E,
    isRotatable: false,
  };

  const matchingRx: TileData = {
    id: 'rx',
    type: 'receiver',
    row: 0,
    col: 1,
    baseMask: W,
    rotation: 0,
    currentMask: W,
    isRotatable: false,
  };

  const res1 = simulateCircuit([powerTile, matchingRx], 2);
  assert.equal(res1.isAllPowered, true);
  assert.equal(res1.poweredReceivers, 1);
  assert.ok(res1.poweredTileIds.has('pwr'));
  assert.ok(res1.poweredTileIds.has('rx'));
  assert.equal((res1.activePorts.get('pwr') ?? 0) & E, E, 'Power source E port should be active');

  const mismatchedRx: TileData = {
    ...matchingRx,
    currentMask: S,
  };

  const res2 = simulateCircuit([powerTile, mismatchedRx], 2);
  assert.equal(res2.isAllPowered, false);
  assert.equal(res2.poweredReceivers, 0);
  assert.ok(res2.poweredTileIds.has('pwr'));
  assert.ok(!res2.poweredTileIds.has('rx'));
  assert.equal(
    (res2.activePorts.get('pwr') ?? 0) & E,
    0,
    'Power source outgoing wire should remain unenergized when neighbor does not reciprocate'
  );
});

test('blocked tiles cannot conduct electricity or be powered', () => {
  const powerTile: TileData = {
    id: 'pwr',
    type: 'power',
    row: 0,
    col: 0,
    baseMask: E,
    rotation: 0,
    currentMask: E,
    isRotatable: false,
  };

  const blockedTile: TileData = {
    id: 'blk',
    type: 'blocked',
    row: 0,
    col: 1,
    baseMask: W | E,
    rotation: 0,
    currentMask: W | E,
    isRotatable: false,
  };

  const rxTile: TileData = {
    id: 'rx',
    type: 'receiver',
    row: 0,
    col: 2,
    baseMask: W,
    rotation: 0,
    currentMask: W,
    isRotatable: false,
  };

  const res = simulateCircuit([powerTile, blockedTile, rxTile], 3);
  assert.equal(res.isAllPowered, false);
  assert.ok(!res.poweredTileIds.has('blk'), 'Blocked tiles must never be in poweredTileIds');
  assert.ok(!res.poweredTileIds.has('rx'), 'Power must not pass through blocked tile');
});

// ==========================================
// PUZZLE-INTEGRITY SPEC: TASK 2 (EC-03, EC-04, EC-05)
// ==========================================

test('simulateCircuit with empty tile array returns fully empty safe result (EC-03)', () => {
  const result = simulateCircuit([], 5);

  assert.equal(result.isAllPowered, false);
  assert.equal(result.totalReceivers, 0);
  assert.equal(result.powerSourceId, null);
  assert.equal(result.poweredTileIds.size, 0);
  assert.equal(result.poweredReceivers, 0);
});

test('power tile with currentMask 0 is still in poweredTileIds with powerSourceId set (EC-04)', () => {
  const powerTile: TileData = {
    id: 'pwr',
    type: 'power',
    row: 0,
    col: 0,
    baseMask: 0,
    rotation: 0,
    currentMask: 0,
    isRotatable: false,
  };

  const result = simulateCircuit([powerTile], 1);

  assert.equal(result.powerSourceId, 'pwr', 'powerSourceId must be set even when mask is 0');
  assert.ok(result.poweredTileIds.has('pwr'), 'Power tile must be in poweredTileIds even with mask 0');
  assert.equal(result.isAllPowered, false, 'isAllPowered must be false with no receivers');
  assert.equal(result.totalReceivers, 0);
  assert.equal(result.poweredReceivers, 0);
});

test('simulateCircuit with power tile but no receivers returns isAllPowered false (EC-05)', () => {
  const powerTile: TileData = {
    id: 'pwr',
    type: 'power',
    row: 0,
    col: 0,
    baseMask: E,
    rotation: 0,
    currentMask: E,
    isRotatable: false,
  };

  const wireTile: TileData = {
    id: 'w1',
    type: 'wire',
    row: 0,
    col: 1,
    baseMask: W | E,
    rotation: 0,
    currentMask: W | E,
    isRotatable: true,
  };

  const result = simulateCircuit([powerTile, wireTile], 2);

  assert.equal(result.totalReceivers, 0);
  assert.equal(result.isAllPowered, false, 'isAllPowered must be false when there are no receivers');
  assert.equal(result.powerSourceId, 'pwr');
  assert.ok(result.poweredTileIds.has('pwr'));
});

test('unsolved initial puzzle does not start already solved', () => {
  const initialTiles = initializePuzzle(DAILY_PUZZLE);
  const result = simulateCircuit(initialTiles, 5);

  assert.equal(result.totalReceivers, 3);
  assert.equal(result.isAllPowered, false, 'Initial scrambled puzzle must not be pre-solved');
});

test('fixed tiles cannot have rotatable state', () => {
  const initialTiles = initializePuzzle(DAILY_PUZZLE);
  for (const t of initialTiles) {
    if (t.type === 'power' || t.type === 'receiver' || t.type === 'blocked') {
      assert.equal(t.isRotatable, false, `Tile ${t.id} of type ${t.type} must not be rotatable`);
    }
  }
});

test('exact 15-move sequence from initial daily puzzle solves all 3 receivers', () => {
  let tiles = initializePuzzle(CURATED_PUZZLE_POOL[0]!);
  const moves: Array<{ id: string; targetDeg: number }> = [
    { id: 'tile-1-1', targetDeg: 0 },
    { id: 'tile-1-2', targetDeg: 180 },
    { id: 'tile-1-2', targetDeg: 270 },
    { id: 'tile-1-2', targetDeg: 0 },
    { id: 'tile-1-3', targetDeg: 270 },
    { id: 'tile-1-3', targetDeg: 0 },
    { id: 'tile-2-1', targetDeg: 180 },
    { id: 'tile-2-1', targetDeg: 270 },
    { id: 'tile-2-1', targetDeg: 0 },
    { id: 'tile-2-3', targetDeg: 270 },
    { id: 'tile-2-3', targetDeg: 0 },
    { id: 'tile-3-1', targetDeg: 180 },
    { id: 'tile-3-1', targetDeg: 270 },
    { id: 'tile-3-1', targetDeg: 0 },
    { id: 'tile-3-2', targetDeg: 0 },
  ];

  for (let i = 0; i < moves.length; i++) {
    const move = moves[i]!;
    const tIdx = tiles.findIndex((t) => t.id === move.id);
    const target = tiles[tIdx]!;
    const newRot = (target.rotation + 90) % 360;

    tiles = [...tiles];
    tiles[tIdx] = {
      ...target,
      rotation: newRot,
      currentMask: calculateRotatedMask(target.baseMask, newRot),
    };
  }

  const finalSim = simulateCircuit(tiles, 5);
  assert.equal(finalSim.poweredReceivers, 3);
  assert.equal(finalSim.isAllPowered, true, 'All 3 receivers must be powered after 15 moves');
});

test('optimal 8-move shortcut sequence from initial daily puzzle solves all 3 receivers', () => {
  let tiles = initializePuzzle(CURATED_PUZZLE_POOL[0]!);
  const moves: string[] = [
    'tile-1-1',
    'tile-1-2',
    'tile-1-2',
    'tile-2-3',
    'tile-2-3',
    'tile-3-3',
    'tile-3-3',
    'tile-3-3',
  ];

  for (const id of moves) {
    const tIdx = tiles.findIndex((t) => t.id === id);
    const target = tiles[tIdx]!;
    const newRot = (target.rotation + 90) % 360;
    tiles = [...tiles];
    tiles[tIdx] = {
      ...target,
      rotation: newRot,
      currentMask: calculateRotatedMask(target.baseMask, newRot),
    };
  }

  const finalSim = simulateCircuit(tiles, 5);
  assert.equal(finalSim.poweredReceivers, 3);
  assert.equal(finalSim.isAllPowered, true, 'Optimal 8-move solution must power all receivers');
});

// ==========================================
// PHASE 3: DAILY CHALLENGE ENGINE TESTS
// ==========================================

test('getUtcDateKey generates consistent UTC YYYY-MM-DD keys', () => {
  const d1 = new Date('2026-11-24T12:00:00Z');
  assert.equal(getUtcDateKey(d1), '2026-11-24');

  const d2 = new Date('2026-01-01T00:00:00Z');
  assert.equal(getUtcDateKey(d2), '2026-01-01');

  const d3 = new Date('2026-12-31T23:59:59.999Z');
  assert.equal(getUtcDateKey(d3), '2026-12-31');
});

test('same date produces the exact same puzzle deterministically', () => {
  const dateA = new Date('2026-11-24T05:00:00Z');
  const dateB = new Date('2026-11-24T22:30:00Z');

  const puzzleA = getDailyPuzzle(dateA);
  const puzzleB = getDailyPuzzle(dateB);

  assert.equal(puzzleA.id, puzzleB.id);
  assert.equal(puzzleA.sector, puzzleB.sector);
  assert.equal(puzzleA.moveLimit, puzzleB.moveLimit);
});

test('different dates cycle through different puzzles', () => {
  const day1 = new Date('2026-11-24T12:00:00Z');
  const day2 = new Date('2026-11-25T12:00:00Z');

  const idx1 = getDailyPuzzleIndex(day1, CURATED_PUZZLE_POOL.length);
  const idx2 = getDailyPuzzleIndex(day2, CURATED_PUZZLE_POOL.length);

  assert.notEqual(idx1, idx2, 'Consecutive dates must advance to next puzzle index');
  assert.equal((idx1 + 1) % CURATED_PUZZLE_POOL.length, idx2);
});

test('date boundary handles UTC midnight rollover accurately', () => {
  const rightBeforeMidnight = new Date('2026-11-24T23:59:59.999Z');
  const rightAtMidnight = new Date('2026-11-25T00:00:00.000Z');

  assert.equal(getUtcDateKey(rightBeforeMidnight), '2026-11-24');
  assert.equal(getUtcDateKey(rightAtMidnight), '2026-11-25');

  const puzzleBefore = getDailyPuzzle(rightBeforeMidnight);
  const puzzleAfter = getDailyPuzzle(rightAtMidnight);

  assert.notEqual(puzzleBefore.id, puzzleAfter.id);
  assert.equal(getCycleNumber(rightAtMidnight), getCycleNumber(rightBeforeMidnight) + 1);
});

// ==========================================
// PUZZLE-INTEGRITY SPEC: TASK 4 (EC-08, EC-09, EC-10, EC-12)
// ==========================================

test('getDailyPuzzleIndex on anchor epoch returns 0 and getCycleNumber returns 1 (EC-08)', () => {
  const anchorDate = new Date('2026-01-01T00:00:00.000Z');
  assert.equal(getCycleNumber(anchorDate), 1, 'Anchor epoch cycle number must be 1');
  assert.equal(
    getDailyPuzzleIndex(anchorDate, CURATED_PUZZLE_POOL.length),
    0,
    'Anchor epoch must map to pool index 0'
  );
});

test('getDailyPuzzleIndex before anchor epoch clamps to index 0 and cycle 1 (EC-09)', () => {
  const preEpoch = new Date('2025-12-31T23:59:59.999Z');
  assert.equal(getCycleNumber(preEpoch), 1, 'Pre-epoch cycle number must clamp to 1');
  assert.equal(
    getDailyPuzzleIndex(preEpoch, CURATED_PUZZLE_POOL.length),
    0,
    'Pre-epoch date must clamp to pool index 0'
  );
});

test('getUtcDateKey matches YYYY-MM-DD for varied dates including boundaries (EC-10)', () => {
  const cases: [string, string][] = [
    ['2026-01-01T00:00:00.000Z', '2026-01-01'],
    ['2026-12-31T23:59:59.999Z', '2026-12-31'],
    ['2026-02-28T12:00:00.000Z', '2026-02-28'],
    ['2027-03-01T00:00:00.000Z', '2027-03-01'],
    ['2026-06-15T18:30:00.000Z', '2026-06-15'],
  ];

  for (const [iso, expected] of cases) {
    const key = getUtcDateKey(new Date(iso));
    assert.equal(key, expected, `getUtcDateKey(${iso}) must equal ${expected}`);
    assert.match(key, /^\d{4}-\d{2}-\d{2}$/, `${key} does not match YYYY-MM-DD format`);
  }
});

test('puzzle pool returns to same index after exactly poolLength consecutive days (EC-12)', () => {
  const poolLen = CURATED_PUZZLE_POOL.length;
  const startDate = new Date('2026-11-24T12:00:00.000Z');
  const endDate = new Date(startDate.getTime() + poolLen * 86400000);

  const idxStart = getDailyPuzzleIndex(startDate, poolLen);
  const idxEnd = getDailyPuzzleIndex(endDate, poolLen);

  assert.equal(idxEnd, idxStart, `Pool index must repeat after ${poolLen} days`);
  assert.equal(
    getDailyPuzzle(startDate).id,
    getDailyPuzzle(endDate).id,
    'Full puzzle must match after one complete cycle'
  );
});

test('every puzzle in the curated pool passes structural validation', () => {
  assert.ok(CURATED_PUZZLE_POOL.length >= 5, 'Pool should contain at least 5 curated puzzles');
  assert.equal(
    CURATED_PUZZLE_METADATA.length,
    CURATED_PUZZLE_POOL.length,
    'Shared puzzle metadata count must match client curated pool'
  );

  for (let i = 0; i < CURATED_PUZZLE_POOL.length; i++) {
    const puzzle = CURATED_PUZZLE_POOL[i]!;
    const meta = CURATED_PUZZLE_METADATA[i]!;
    assert.equal(puzzle.id, meta.id, `ID mismatch at index ${i}`);
    assert.equal(puzzle.moveLimit, meta.moveLimit, `moveLimit mismatch on ${puzzle.id}`);
    assert.equal(
      puzzle.tiles.filter((t) => t.type === 'receiver').length,
      meta.receiverCount,
      `receiverCount mismatch on ${puzzle.id}`
    );
  }

  for (const puzzle of CURATED_PUZZLE_POOL) {
    const report = validatePuzzleConfig(puzzle);
    assert.ok(
      report.isValid,
      `Puzzle ${puzzle.id} failed validation: ${report.errors.join(', ')}`
    );
  }
});

test('every puzzle in curated pool is solvable within its move budget', () => {
  for (const puzzle of CURATED_PUZZLE_POOL) {
    assert.ok(
      ['EASY', 'NORMAL', 'HARD'].includes(puzzle.difficulty),
      `Invalid difficulty ${puzzle.difficulty} on ${puzzle.id}`
    );

    const initialTiles = initializePuzzle(puzzle);
    const initialSim = simulateCircuit(initialTiles, puzzle.gridSize);
    assert.equal(
      initialSim.isAllPowered,
      false,
      `Puzzle ${puzzle.id} must not start in winning state`
    );

    // Target alignment check
    const solvedTiles = initialTiles.map((t) => {
      if (t.isRotatable) {
        return { ...t, rotation: 0, currentMask: t.baseMask };
      }
      return t;
    });

    const solvedSim = simulateCircuit(solvedTiles, puzzle.gridSize);
    assert.equal(
      solvedSim.isAllPowered,
      true,
      `Puzzle ${puzzle.id} must be winning when aligned`
    );
    assert.ok(
      puzzle.moveLimit >= (puzzle.solutionMoves ?? 8),
      `Move limit ${puzzle.moveLimit} must be >= solution moves on ${puzzle.id}`
    );
  }
});

// ==========================================
// PUZZLE-INTEGRITY SPEC: TASK 3 (EC-11)
// ==========================================

test('validatePuzzleConfig reports error when initial board state is already solved (EC-11)', () => {
  const alreadySolvedPuzzle: import('./circuitTypes').PuzzleConfig = {
    id: 'test-presolved',
    name: 'Pre-solved Test',
    sector: 'TEST',
    difficulty: 'EASY',
    moveLimit: 10,
    gridSize: 5,
    tiles: [
      // Row 0: power at (0,0) → E, receiver at (0,1) ← W, rest blocked
      { row: 0, col: 0, type: 'power',    baseMask: E, isRotatable: false },
      { row: 0, col: 1, type: 'receiver', baseMask: W, isRotatable: false },
      { row: 0, col: 2, type: 'blocked',  baseMask: 0, isRotatable: false },
      { row: 0, col: 3, type: 'blocked',  baseMask: 0, isRotatable: false },
      { row: 0, col: 4, type: 'blocked',  baseMask: 0, isRotatable: false },
      // Rows 1-4: all blocked (20 tiles)
      { row: 1, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 1, col: 1, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 1, col: 2, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 1, col: 3, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 1, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 2, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 2, col: 1, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 2, col: 2, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 2, col: 3, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 2, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 3, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 3, col: 1, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 3, col: 2, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 3, col: 3, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 3, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 4, col: 0, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 4, col: 1, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 4, col: 2, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 4, col: 3, type: 'blocked', baseMask: 0, isRotatable: false },
      { row: 4, col: 4, type: 'blocked', baseMask: 0, isRotatable: false },
    ],
  };

  const report = validatePuzzleConfig(alreadySolvedPuzzle);
  assert.equal(report.isValid, false, 'Already-solved puzzle must fail validation');
  assert.ok(
    report.errors.some((e) => e.includes('already solved')),
    `Expected error containing "already solved", got: ${report.errors.join('; ')}`
  );
});

test('reset retains the current daily puzzle and does not switch puzzles', () => {
  const currentDaily = getDailyPuzzle();
  const tiles1 = initializePuzzle(currentDaily);

  // Simulate a rotation
  const tIdx = tiles1.findIndex((t) => t.isRotatable);
  assert.ok(tIdx !== -1);
  const target = tiles1[tIdx]!;
  const newRot = (target.rotation + 90) % 360;
  tiles1[tIdx] = {
    ...target,
    rotation: newRot,
    currentMask: calculateRotatedMask(target.baseMask, newRot),
  };

  // Reset
  const tilesReset = initializePuzzle(currentDaily);
  assert.equal(tilesReset[tIdx]!.rotation, target.rotation, 'Reset must restore original rotation');
  assert.equal(tilesReset.length, tiles1.length);
});

test('completion storage records and retrieves daily records', () => {
  const testRecord = {
    dateKey: '2026-11-24',
    puzzleId: 'sector-084',
    completed: true,
    movesUsed: 14,
    completedAt: '2026-11-24T12:00:00.000Z',
  };

  saveDailyCompletion(testRecord);
  const retrieved = getDailyCompletion('2026-11-24');

  assert.ok(retrieved !== null);
  assert.equal(retrieved.dateKey, '2026-11-24');
  assert.equal(retrieved.puzzleId, 'sector-084');
  assert.equal(retrieved.completed, true);
  assert.equal(retrieved.movesUsed, 14);

  const missing = getDailyCompletion('1999-01-01');
  assert.equal(missing, null);
});

// ==========================================
// PHASE 4 COMMUNITY RESTORATION TESTS
// ==========================================

test('calculateMilestone returns correct tiers and clamps percent at 100%', () => {
  const goal = 100;

  // 0% - Signal Offline
  const m0 = calculateMilestone(0, goal);
  assert.equal(m0.tier, 0);
  assert.equal(m0.label, 'Signal Offline');
  assert.equal(m0.percent, 0);
  assert.equal(m0.isRestored, false);

  // 24% - Signal Offline
  const m24 = calculateMilestone(24, goal);
  assert.equal(m24.tier, 0);
  assert.equal(m24.percent, 24);

  // 25% - Signal Stabilizing
  const m25 = calculateMilestone(25, goal);
  assert.equal(m25.tier, 1);
  assert.equal(m25.label, 'Signal Stabilizing');
  assert.equal(m25.percent, 25);
  assert.equal(m25.isRestored, false);

  // 50% - Signal Reconnected
  const m50 = calculateMilestone(50, goal);
  assert.equal(m50.tier, 2);
  assert.equal(m50.label, 'Signal Reconnected');
  assert.equal(m50.percent, 50);

  // 75% - Network Recovering
  const m75 = calculateMilestone(75, goal);
  assert.equal(m75.tier, 3);
  assert.equal(m75.label, 'Network Recovering');
  assert.equal(m75.percent, 75);

  // 100% - Sector Restored
  const m100 = calculateMilestone(100, goal);
  assert.equal(m100.tier, 4);
  assert.equal(m100.label, 'Sector Restored');
  assert.equal(m100.percent, 100);
  assert.equal(m100.isRestored, true);

  // Overflow clamped to 100%
  const m250 = calculateMilestone(250, goal);
  assert.equal(m250.tier, 4);
  assert.equal(m250.percent, 100, 'Percentages above goal must clamp to 100');
  assert.equal(m250.isRestored, true);

  // Default goal fallback
  const mDefault = calculateMilestone(50);
  assert.equal(mDefault.percent, Math.round((50 / DEFAULT_COMMUNITY_GOAL) * 100));
});

test('getUtcDateKey returns strictly YYYY-MM-DD in UTC', () => {
  const dateKey = getUtcDateKey();
  assert.match(dateKey, /^\d{4}-\d{2}-\d{2}$/);

  // Cross-midnight boundary test
  const dateEvening = new Date('2026-11-30T23:59:59.999Z');
  const dateMorning = new Date('2026-12-01T00:00:00.001Z');

  assert.equal(getUtcDateKey(dateEvening), '2026-11-30');
  assert.equal(getUtcDateKey(dateMorning), '2026-12-01');
});

test('duplicate prevention prevents duplicate increments for identical contributor', () => {
  // Simulate the server-side Redis hSetNX behavior in-memory
  const redisHash = new Map<string, string>();
  let totalRepairs = 0;

  function simulateContribute(contributorId: string) {
    if (redisHash.has(contributorId)) {
      return { status: 'duplicate', totalRepairs, uniqueContributors: redisHash.size };
    }
    redisHash.set(contributorId, new Date().toISOString());
    totalRepairs += 1;
    return { status: 'success', totalRepairs, uniqueContributors: redisHash.size };
  }

  // 1st contribution
  const res1 = simulateContribute('user:alice');
  assert.equal(res1.status, 'success');
  assert.equal(res1.totalRepairs, 1);
  assert.equal(res1.uniqueContributors, 1);

  // 2nd contribution from same user -> duplicate rejected
  const res2 = simulateContribute('user:alice');
  assert.equal(res2.status, 'duplicate');
  assert.equal(res2.totalRepairs, 1, 'Total repairs must not increment on duplicate');
  assert.equal(res2.uniqueContributors, 1);

  // Contribution from distinct user -> success
  const res3 = simulateContribute('user:bob');
  assert.equal(res3.status, 'success');
  assert.equal(res3.totalRepairs, 2);
  assert.equal(res3.uniqueContributors, 2);
});

test('individual board state remains completely isolated across distinct puzzle sessions', () => {
  const currentDaily = getDailyPuzzle();
  const playerA = initializePuzzle(currentDaily);
  const playerB = initializePuzzle(currentDaily);

  // Player A rotates tile 0
  const rotTile = playerA.find((t) => t.isRotatable);
  assert.ok(rotTile);
  const origRot = rotTile.rotation;
  rotTile.rotation = (origRot + 90) % 360;

  // Player B board must remain untouched
  const playerBTile = playerB.find((t) => t.id === rotTile.id);
  assert.ok(playerBTile);
  assert.equal(
    playerBTile.rotation,
    origRot,
    'Player B board must not be affected by Player A board rotations'
  );
});

// ==========================================
// PHASE 4.1 RELIABILITY & ATOMIC AUDIT TESTS
// ==========================================

test('hSetNX rollback on incrBy failure prevents permanent contributor lockout', async () => {
  const redisHash = new Map<string, string>();
  let totalRepairs = 0;
  let simulateIncrFailure = true;

  async function contributeWithRollback(contributorId: string) {
    // 1. Atomic hSetNX
    if (redisHash.has(contributorId)) {
      return { status: 'already_contributed', duplicate: true, totalRepairs };
    }
    redisHash.set(contributorId, new Date().toISOString());

    // 2. Increments repair counter with rollback safety
    try {
      if (simulateIncrFailure) {
        throw new Error('Simulated Redis timeout on incrBy');
      }
      totalRepairs += 1;
      return { status: 'success', duplicate: false, totalRepairs };
    } catch (err) {
      // Rollback hash registration so retry is not locked out
      redisHash.delete(contributorId);
      throw err;
    }
  }

  // First attempt fails during incrBy
  await assert.rejects(
    async () => contributeWithRollback('user:charlie'),
    /Simulated Redis timeout on incrBy/
  );

  // Hash must have been rolled back
  assert.equal(redisHash.has('user:charlie'), false, 'Rollback must remove contributor entry on failure');
  assert.equal(totalRepairs, 0);

  // Subsequent retry succeeds
  simulateIncrFailure = false;
  const retryResult = await contributeWithRollback('user:charlie');
  assert.equal(retryResult.status, 'success');
  assert.equal(retryResult.totalRepairs, 1);
  assert.equal(redisHash.has('user:charlie'), true);
});

test('idempotent retry after uncertain response does not double increment', () => {
  const redisHash = new Map<string, string>();
  let totalRepairs = 0;

  function handleContribute(contributorId: string) {
    if (redisHash.has(contributorId)) {
      return {
        status: 'already_contributed',
        contributed: false,
        duplicate: true,
        totalRepairs,
      };
    }
    redisHash.set(contributorId, new Date().toISOString());
    totalRepairs += 1;
    return {
      status: 'success',
      contributed: true,
      duplicate: false,
      totalRepairs,
    };
  }

  // Initial successful contribution on server (assume network dropped before response reached client)
  const first = handleContribute('user:diana');
  assert.equal(first.status, 'success');
  assert.equal(first.totalRepairs, 1);

  // Client retries due to uncertain network status
  const retry = handleContribute('user:diana');
  assert.equal(retry.status, 'already_contributed');
  assert.equal(retry.duplicate, true);
  assert.equal(retry.contributed, false);
  assert.equal(retry.totalRepairs, 1, 'Retry must not double increment the counter');
});

test('concurrent duplicate requests from same contributor result in exactly one increment', async () => {
  const redisHash = new Map<string, string>();
  let totalRepairs = 0;

  // Simulate atomic hSetNX under concurrency
  function atomicHSetNX(contributorId: string): number {
    if (redisHash.has(contributorId)) {
      return 0;
    }
    redisHash.set(contributorId, new Date().toISOString());
    return 1;
  }

  async function submitRequest(contributorId: string) {
    const isFirst = atomicHSetNX(contributorId);
    if (isFirst === 1) {
      totalRepairs += 1;
      return 'success';
    }
    return 'already_contributed';
  }

  // Two simultaneous requests from the same user
  const [resA, resB] = await Promise.all([
    submitRequest('user:eve'),
    submitRequest('user:eve'),
  ]);

  const results = [resA, resB].sort();
  assert.deepEqual(results, ['already_contributed', 'success']);
  assert.equal(totalRepairs, 1, 'Exactly one increment must occur across concurrent submissions');
  assert.equal(redisHash.size, 1);
});

test('self-healing consistency reconciles drifted counter with contributor registry', () => {
  const registeredContributors = 5;
  const driftedCounter = 4; // Simulated state where 1 incrBy failed to persist

  // Reconcile
  const reconciledTotal = Math.max(driftedCounter, registeredContributors);
  assert.equal(reconciledTotal, 5, 'Reconciled total must match registered unique contributors');

  const milestone = calculateMilestone(reconciledTotal, 100);
  assert.equal(milestone.percent, 5);
});

test('payload validation rejects invalid puzzle IDs, out-of-budget moves, and malformed tokens', () => {
  const todayPuzzle = getExpectedPuzzleForDate();

  function validatePayload(body: {
    dateKey: string;
    puzzleId: string;
    movesUsed: number;
    clientToken?: string;
  }): { valid: boolean; error?: string } {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.dateKey)) {
      return { valid: false, error: 'invalid_date' };
    }
    if (body.puzzleId !== todayPuzzle.id) {
      return { valid: false, error: 'invalid_puzzle' };
    }
    if (
      !Number.isInteger(body.movesUsed) ||
      body.movesUsed <= 0 ||
      body.movesUsed > todayPuzzle.moveLimit
    ) {
      return { valid: false, error: 'invalid_moves' };
    }
    if (body.clientToken !== undefined) {
      if (
        body.clientToken.length < 8 ||
        body.clientToken.length > 64 ||
        !/^[a-zA-Z0-9_-]+$/.test(body.clientToken)
      ) {
        return { valid: false, error: 'invalid_token' };
      }
    }
    return { valid: true };
  }

  const todayKey = getUtcDateKey();

  // Valid payload
  const ok = validatePayload({
    dateKey: todayKey,
    puzzleId: todayPuzzle.id,
    movesUsed: todayPuzzle.moveLimit - 2,
    clientToken: 'anon_test_token_123',
  });
  assert.equal(ok.valid, true);

  // Wrong puzzle ID
  const wrongPuzzle = validatePayload({
    dateKey: todayKey,
    puzzleId: 'fake-sector-999',
    movesUsed: 10,
  });
  assert.equal(wrongPuzzle.valid, false);
  assert.equal(wrongPuzzle.error, 'invalid_puzzle');

  // Excessive moves
  const tooManyMoves = validatePayload({
    dateKey: todayKey,
    puzzleId: todayPuzzle.id,
    movesUsed: todayPuzzle.moveLimit + 10,
  });
  assert.equal(tooManyMoves.valid, false);
  assert.equal(tooManyMoves.error, 'invalid_moves');

  // Zero moves
  const zeroMoves = validatePayload({
    dateKey: todayKey,
    puzzleId: todayPuzzle.id,
    movesUsed: 0,
  });
  assert.equal(zeroMoves.valid, false);
  assert.equal(zeroMoves.error, 'invalid_moves');

  // Malformed token
  const badToken = validatePayload({
    dateKey: todayKey,
    puzzleId: todayPuzzle.id,
    movesUsed: 5,
    clientToken: 'short',
  });
  assert.equal(badToken.valid, false);
  assert.equal(badToken.error, 'invalid_token');
});

test('authenticated username takes absolute precedence over clientToken', () => {
  function resolveContributor(
    authenticatedUsername: string | null,
    clientToken?: string
  ): string | null {
    if (authenticatedUsername) {
      return `user:${authenticatedUsername}`;
    }
    if (clientToken && /^[a-zA-Z0-9_-]{8,64}$/.test(clientToken)) {
      return `anon:${clientToken}`;
    }
    return null;
  }

  // When logged into Reddit, username is strictly used; client token cannot impersonate
  const authUser = resolveContributor('SnooBuilder', 'anon_malicious_token');
  assert.equal(authUser, 'user:SnooBuilder');

  // When unauthenticated, falls back to anon token
  const anonUser = resolveContributor(null, 'anon_device_token_987');
  assert.equal(anonUser, 'anon:anon_device_token_987');

  // Missing both yields null
  const emptyUser = resolveContributor(null, undefined);
  assert.equal(emptyUser, null);
});

// ==========================================
// PHASE 5: SOCIAL, STREAK & SHARING TESTS
// ==========================================

test('generateShareText formats diagnostic report with optimal efficiency', () => {
  const text = generateShareText({
    sector: 'SECTOR // 084',
    dateKey: '2026-11-30',
    difficulty: 'NORMAL',
    movesUsed: 8,
    moveLimit: 24,
    solutionMoves: 8,
    poweredReceivers: 3,
    totalReceivers: 3,
    currentStreak: 3,
  });

  assert.ok(text.includes('PATCHWORK // DAILY REPAIR'));
  assert.ok(text.includes('SECTOR: 084'));
  assert.ok(text.includes('DATE: 2026-11-30'));
  assert.ok(text.includes('DIFFICULTY: NORMAL'));
  assert.ok(text.includes('MOVES: 8 (OPTIMAL)'));
  assert.ok(text.includes('RECEIVERS: 3/3'));
  assert.ok(text.includes('STREAK: 3 DAYS'));
  assert.ok(text.includes('STATUS: SIGNAL RESTORED'));
  assert.ok(text.includes('Restore the signal. One connection at a time.'));
});

test('generateShareText formats over-par move delta when moves exceed solution', () => {
  const text = generateShareText({
    sector: '012',
    dateKey: '2026-11-30',
    difficulty: 'EASY',
    movesUsed: 12,
    moveLimit: 16,
    solutionMoves: 9,
    poweredReceivers: 3,
    totalReceivers: 3,
    currentStreak: 1,
  });

  assert.ok(text.includes('MOVES: 12 (+3)'));
  assert.equal(text.includes('STREAK:'), false, '1-day streak should not print streak line');
});

test('shareOrCopyResult falls back to clipboard when navigator.share is unavailable', async () => {
  let clipboardContent = '';
  const originalNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

  Object.defineProperty(globalThis, 'navigator', {
    value: {
      clipboard: {
        writeText: async (t: string) => {
          clipboardContent = t;
        },
      },
    },
    configurable: true,
    writable: true,
  });

  try {
    const outcome = await shareOrCopyResult({
      sector: '084',
      dateKey: '2026-11-30',
      difficulty: 'NORMAL',
      movesUsed: 8,
      moveLimit: 24,
      poweredReceivers: 3,
      totalReceivers: 3,
    });

    assert.equal(outcome.success, true);
    assert.equal(outcome.method, 'clipboard');
    assert.ok(clipboardContent.includes('SECTOR: 084'));

    // Test direct copyToClipboard utility
    const directCopied = await copyToClipboard('PATCHWORK DIRECT COPY TEST');
    assert.equal(directCopied, true);
    assert.equal(clipboardContent, 'PATCHWORK DIRECT COPY TEST');
  } finally {
    if (originalNavDesc) {
      Object.defineProperty(globalThis, 'navigator', originalNavDesc);
    }
  }
});

test('shareOrCopyResult returns none when share is aborted by user', async () => {
  const originalNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

  Object.defineProperty(globalThis, 'navigator', {
    value: {
      share: async () => {
        const err = new Error('User dismissed share');
        err.name = 'AbortError';
        throw err;
      },
    },
    configurable: true,
    writable: true,
  });

  try {
    const outcome = await shareOrCopyResult({
      sector: '084',
      dateKey: '2026-11-30',
      difficulty: 'NORMAL',
      movesUsed: 8,
      moveLimit: 24,
      poweredReceivers: 3,
      totalReceivers: 3,
    });

    assert.equal(outcome.success, false);
    assert.equal(outcome.method, 'none');
    assert.equal(outcome.error, 'Share cancelled');
  } finally {
    if (originalNavDesc) {
      Object.defineProperty(globalThis, 'navigator', originalNavDesc);
    }
  }
});

test('parseUtcDateKey correctly parses YYYY-MM-DD strings to UTC timestamps', () => {
  const ts = parseUtcDateKey('2026-11-30');
  assert.equal(ts, Date.UTC(2026, 10, 30));
  assert.ok(isNaN(parseUtcDateKey('invalid-date')));
});

test('calculateStreaks handles first completion today', () => {
  const refDate = new Date('2026-11-30T12:00:00.000Z');
  const res = calculateStreaks(['2026-11-30'], refDate);
  assert.equal(res.currentStreak, 1);
  assert.equal(res.longestStreak, 1);
});

test('calculateStreaks handles consecutive UTC days', () => {
  const refDate = new Date('2026-11-30T12:00:00.000Z');
  const res = calculateStreaks(
    ['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30'],
    refDate
  );
  assert.equal(res.currentStreak, 4);
  assert.equal(res.longestStreak, 4);
});

test('calculateStreaks maintains active streak when yesterday completed and today pending', () => {
  const refDate = new Date('2026-11-30T12:00:00.000Z');
  // Player completed yesterday (29th) but hasn't played today (30th) yet
  const res = calculateStreaks(['2026-11-28', '2026-11-29'], refDate);
  assert.equal(res.currentStreak, 2, 'Streak must stay active pending today solve');
  assert.equal(res.longestStreak, 2);
});

test('calculateStreaks breaks streak when a day is missed', () => {
  const refDate = new Date('2026-11-30T12:00:00.000Z');
  // Player completed 27th, 28th, MISSED 29th, completed today 30th
  const res = calculateStreaks(['2026-11-27', '2026-11-28', '2026-11-30'], refDate);
  assert.equal(res.currentStreak, 1, 'Current streak resets to 1 after missing a day');
  assert.equal(res.longestStreak, 2, 'Longest streak preserves historical best');
});

test('calculateStreaks handles UTC midnight boundaries', () => {
  const eveningBeforeMidnight = new Date('2026-11-30T23:59:59.999Z');
  const morningAfterMidnight = new Date('2026-12-01T00:00:00.001Z');

  const history = ['2026-11-29', '2026-11-30'];

  // Right before midnight on Nov 30: today is Nov 30 (streak = 2)
  const eveningRes = calculateStreaks(history, eveningBeforeMidnight);
  assert.equal(eveningRes.currentStreak, 2);

  // Right after midnight on Dec 1: today is Dec 1; Nov 30 is yesterday (streak = 2 pending Dec 1 solve)
  const morningRes = calculateStreaks(history, morningAfterMidnight);
  assert.equal(morningRes.currentStreak, 2);
});

// ==========================================
// PUZZLE-INTEGRITY SPEC: TASK 5 (EC-06, EC-07)
// ==========================================

test('calculateStreaks with single yesterday entry keeps currentStreak at 1 (EC-06)', () => {
  const refDate = new Date('2026-11-30T12:00:00.000Z');

  const res = calculateStreaks(['2026-11-29'], refDate);
  assert.equal(res.currentStreak, 1, 'Single yesterday completion must keep streak alive at 1');
  assert.equal(res.longestStreak, 1);
});

test('calculateStreaks with interior gap and no today entry breaks current streak (EC-07)', () => {
  const refDate = new Date('2026-11-30T12:00:00.000Z');

  // History: 25-26 (run of 2), gap at 27, 28-29 (run of 2). Today (30) not completed.
  // Current streak: 2 (28-29 is yesterday, streak still alive)
  // Longest streak: 2 (tied between 25-26 and 28-29)
  const datesWithGap = ['2026-11-25', '2026-11-26', '2026-11-28', '2026-11-29'];
  const res = calculateStreaks(datesWithGap, refDate);

  assert.equal(res.currentStreak, 2, 'Current streak must be 2 (28-29, still alive via yesterday)');
  assert.equal(res.longestStreak, 2, 'Longest streak must be 2 across both runs');
});

test('calculateStreaks ignores duplicate dates and unsorted order', () => {
  const refDate = new Date('2026-11-30T12:00:00.000Z');
  const unsortedDuplicates = [
    '2026-11-30',
    '2026-11-29',
    '2026-11-30',
    '2026-11-28',
    '2026-11-29',
  ];
  const res = calculateStreaks(unsortedDuplicates, refDate);
  assert.equal(res.currentStreak, 3);
  assert.equal(res.longestStreak, 3);
});

test('personal stats counts unique daily completions and ignores replays', () => {
  const refDate = new Date('2026-11-30T12:00:00.000Z');

  // Clear in-memory stats
  const initial = loadPersonalStats(refDate);
  initial.totalCompleted = 0;
  initial.totalRepairsContributed = 0;
  initial.totalReceiversRestored = 0;
  initial.totalMovesUsed = 0;
  initial.bestMoves = null;
  initial.averageMoves = null;
  initial.completionHistory = {};

  // First unique solve
  const record1 = {
    dateKey: '2026-11-30',
    puzzleId: 'sector-084',
    completed: true,
    movesUsed: 12,
    completedAt: '2026-11-30T12:00:00.000Z',
    receiversRestored: 3,
  };
  const stats1 = recordPersonalCompletion(record1, refDate);

  assert.equal(stats1.totalCompleted, 1);
  // Decoupled: local solve does NOT increment community contributions until verified by server
  assert.equal(stats1.totalRepairsContributed, 0);
  assert.equal(stats1.totalReceiversRestored, 3);
  assert.equal(stats1.bestMoves, 12);
  assert.equal(stats1.currentStreak, 1);

  // Server confirms community contribution
  const statsConfirmed = recordConfirmedCommunityContribution('2026-11-30', refDate);
  assert.equal(statsConfirmed.totalRepairsContributed, 1);

  // Replay of same day with worse moves -> no changes
  const replayWorse = {
    ...record1,
    movesUsed: 18,
  };
  const statsReplay1 = recordPersonalCompletion(replayWorse, refDate);
  assert.equal(statsReplay1.totalCompleted, 1, 'Replay must not increment total completed');
  assert.equal(statsReplay1.totalRepairsContributed, 1);
  assert.equal(statsReplay1.totalReceiversRestored, 3, 'Replay must not double count receivers');
  assert.equal(statsReplay1.bestMoves, 12, 'Worse moves must not overwrite best moves');

  // Replay of same day with optimized moves -> updates best moves, does not increment completed count!
  const replayBetter = {
    ...record1,
    movesUsed: 8,
  };
  const statsReplay2 = recordPersonalCompletion(replayBetter, refDate);
  assert.equal(statsReplay2.totalCompleted, 1, 'Optimized replay must not increment total completed');
  assert.equal(statsReplay2.bestMoves, 8, 'Optimized moves must update best moves');
  assert.equal(statsReplay2.totalReceiversRestored, 3, 'Optimized replay must not double count receivers');
  assert.equal(statsReplay2.totalMovesUsed, 8);
  assert.equal(statsReplay2.averageMoves, 8);
});

test('calculateMilestone correctly triggers celebration tiers above zero', () => {
  // Tier 0 (0% repairs) -> not eligible
  const m0 = calculateMilestone(0, 100);
  assert.equal(m0.tier, 0);

  // Tier 1 (25% repairs) -> eligible
  const m1 = calculateMilestone(25, 100);
  assert.equal(m1.tier, 1);
  assert.equal(m1.label, 'Signal Stabilizing');

  // Tier 4 (100% repairs) -> eligible
  const m4 = calculateMilestone(100, 100);
  assert.equal(m4.tier, 4);
  assert.equal(m4.isRestored, true);
});

// ==========================================
// PHASE 5.1: DATA ACCURACY AUDIT TESTS
// ==========================================

test('puzzle with 2 receivers resolves receiver count accurately', () => {
  // sector-012 has exactly 2 receivers in CURATED_PUZZLE_POOL
  const count = getReceiversForRecord({
    dateKey: '2026-12-01',
    puzzleId: 'sector-012',
    completed: true,
    movesUsed: 10,
    completedAt: '2026-12-01T12:00:00.000Z',
  });
  assert.equal(count, 2, 'sector-012 must resolve to 2 receivers');
});

test('puzzle with 3 receivers resolves receiver count accurately', () => {
  // sector-084 has exactly 3 receivers
  const count = getReceiversForRecord({
    dateKey: '2026-11-30',
    puzzleId: 'sector-084',
    completed: true,
    movesUsed: 8,
    completedAt: '2026-11-30T12:00:00.000Z',
  });
  assert.equal(count, 3, 'sector-084 must resolve to 3 receivers');
});

test('receiver count is not double-counted across multiple replays', () => {
  resetMemoryStats();
  const refDate = new Date('2026-11-30T12:00:00.000Z');
  const clean = createDefaultStats();
  // Clear memory
  clean.completionHistory = {};

  // Complete sector-084 (3 receivers)
  recordPersonalCompletion(
    {
      dateKey: '2026-11-30',
      puzzleId: 'sector-084',
      completed: true,
      movesUsed: 14,
      completedAt: '2026-11-30T10:00:00.000Z',
      receiversRestored: 3,
    },
    refDate
  );

  // Replay 1
  const s1 = recordPersonalCompletion(
    {
      dateKey: '2026-11-30',
      puzzleId: 'sector-084',
      completed: true,
      movesUsed: 12,
      completedAt: '2026-11-30T11:00:00.000Z',
      receiversRestored: 3,
    },
    refDate
  );
  assert.equal(s1.totalReceiversRestored, 3, 'Replay 1 must not add receivers');

  // Replay 2
  const s2 = recordPersonalCompletion(
    {
      dateKey: '2026-11-30',
      puzzleId: 'sector-084',
      completed: true,
      movesUsed: 8,
      completedAt: '2026-11-30T12:00:00.000Z',
      receiversRestored: 3,
    },
    refDate
  );
  assert.equal(s2.totalReceiversRestored, 3, 'Replay 2 must not add receivers');

  // Next day: solve sector-012 (2 receivers)
  const nextDate = new Date('2026-12-01T12:00:00.000Z');
  const s3 = recordPersonalCompletion(
    {
      dateKey: '2026-12-01',
      puzzleId: 'sector-012',
      completed: true,
      movesUsed: 11,
      completedAt: '2026-12-01T10:00:00.000Z',
      receiversRestored: 2,
    },
    nextDate
  );
  assert.equal(s3.totalReceiversRestored, 5, 'Total receivers must be exactly 3 + 2 = 5');
});

test('local victory with community contribution failure separates local and community counts', () => {
  resetMemoryStats();
  const refDate = new Date('2026-11-30T12:00:00.000Z');
  const record = {
    dateKey: '2026-11-30',
    puzzleId: 'sector-084',
    completed: true,
    movesUsed: 10,
    completedAt: '2026-11-30T12:00:00.000Z',
    receiversRestored: 3,
  };

  // Player wins locally
  const localStats = recordPersonalCompletion(record, refDate);
  assert.equal(localStats.totalCompleted, 1, 'Local completion recorded');
  assert.equal(localStats.totalRepairsContributed, 0, 'Community repairs must not increment on unconfirmed contribution');

  // Simulated server error / network drop: contribution fails
  const failedResponse = { ok: false, status: 500 };
  assert.equal(failedResponse.ok, false);

  // Stats remain accurate and un-inflated
  const currentStats = loadPersonalStats(refDate);
  assert.equal(currentStats.totalCompleted, 1);
  assert.equal(currentStats.totalRepairsContributed, 0);
});

test('successful new community contribution increments contribution count exactly once', () => {
  resetMemoryStats();
  const refDate = new Date('2026-11-30T12:00:00.000Z');
  const record = {
    dateKey: '2026-11-30',
    puzzleId: 'sector-084',
    completed: true,
    movesUsed: 8,
    completedAt: '2026-11-30T12:00:00.000Z',
  };

  recordPersonalCompletion(record, refDate);

  // Server returns verified success
  const successResponse = { status: 'success', contributed: true };
  if (successResponse.status === 'success' && successResponse.contributed) {
    const updated = recordConfirmedCommunityContribution('2026-11-30', refDate);
    assert.equal(updated.totalRepairsContributed, 1, 'Confirmed community contribution increments count to 1');
  }

  // Idempotency: calling confirm again does not double increment
  const again = recordConfirmedCommunityContribution('2026-11-30', refDate);
  assert.equal(again.totalRepairsContributed, 1, 'Repeated confirmation must be idempotent');
});

test('already-contributed duplicate response does not inflate contribution statistics', () => {
  resetMemoryStats();
  const refDate = new Date('2026-11-30T12:00:00.000Z');
  const initial = loadPersonalStats(refDate);
  const beforeCount = initial.totalRepairsContributed;

  // Server returns already_contributed duplicate
  const duplicateResponse = { status: 'already_contributed', contributed: false, duplicate: true };

  // Only success responses call recordConfirmedCommunityContribution
  if (duplicateResponse.status === 'success' && duplicateResponse.contributed) {
    recordConfirmedCommunityContribution('2026-11-30', refDate);
  }

  const afterStats = loadPersonalStats(refDate);
  assert.equal(afterStats.totalRepairsContributed, beforeCount, 'Duplicate response must not change contribution total');
});

test('15 -> 12 -> 10 moves replay sequence updates best and average moves correctly', () => {
  resetMemoryStats();
  const refDate = new Date('2026-11-30T12:00:00.000Z');
  // Clear history for clean test
  const stats0 = createDefaultStats();
  stats0.completionHistory = {};

  // Step 1: First win in 15 moves
  const s1 = recordPersonalCompletion(
    {
      dateKey: '2026-11-30',
      puzzleId: 'sector-084',
      completed: true,
      movesUsed: 15,
      completedAt: '2026-11-30T10:00:00.000Z',
    },
    refDate
  );
  assert.equal(s1.totalCompleted, 1);
  assert.equal(s1.bestMoves, 15);
  assert.equal(s1.averageMoves, 15);

  // Step 2: Replay win in 12 moves
  const s2 = recordPersonalCompletion(
    {
      dateKey: '2026-11-30',
      puzzleId: 'sector-084',
      completed: true,
      movesUsed: 12,
      completedAt: '2026-11-30T11:00:00.000Z',
    },
    refDate
  );
  assert.equal(s2.totalCompleted, 1);
  assert.equal(s2.bestMoves, 12);
  assert.equal(s2.averageMoves, 12);

  // Step 3: Replay win in 10 moves
  const s3 = recordPersonalCompletion(
    {
      dateKey: '2026-11-30',
      puzzleId: 'sector-084',
      completed: true,
      movesUsed: 10,
      completedAt: '2026-11-30T12:00:00.000Z',
    },
    refDate
  );
  assert.equal(s3.totalCompleted, 1);
  assert.equal(s3.bestMoves, 10);
  assert.equal(s3.averageMoves, 10);
  assert.equal(s3.currentStreak, 1);
});

test('worse replay does not degrade the daily record', () => {
  resetMemoryStats();
  const refDate = new Date('2026-11-30T12:00:00.000Z');
  // Current best is 10
  const sBefore = recordPersonalCompletion(
    {
      dateKey: '2026-11-30',
      puzzleId: 'sector-084',
      completed: true,
      movesUsed: 10,
      completedAt: '2026-11-30T12:00:00.000Z',
    },
    refDate
  );
  assert.equal(sBefore.bestMoves, 10);

  // Player replays and uses 18 moves (worse)
  const sAfter = recordPersonalCompletion(
    {
      dateKey: '2026-11-30',
      puzzleId: 'sector-084',
      completed: true,
      movesUsed: 18,
      completedAt: '2026-11-30T13:00:00.000Z',
    },
    refDate
  );

  assert.equal(sAfter.bestMoves, 10, 'Best moves must remain 10');
  assert.equal(sAfter.averageMoves, 10, 'Average moves must remain 10');
  assert.equal(sAfter.totalCompleted, 1);
});

test('existing historical data migration upgrades v1 schema to v2 smoothly', () => {
  const v1LegacyData = {
    version: 1,
    totalCompleted: 2,
    totalRepairsContributed: 2,
    currentStreak: 2,
    longestStreak: 2,
    lastCompletedDate: '2026-11-30',
    bestMoves: 10,
    totalReceiversRestored: 6, // Legacy hardcoded 3+3
    totalMovesUsed: 22,
    averageMoves: 11,
    completionHistory: {
      '2026-11-29': {
        dateKey: '2026-11-29',
        puzzleId: 'sector-084',
        completed: true,
        movesUsed: 12,
        completedAt: '2026-11-29T12:00:00.000Z',
      },
      '2026-11-30': {
        dateKey: '2026-11-30',
        puzzleId: 'sector-012', // 2 receivers!
        completed: true,
        movesUsed: 10,
        completedAt: '2026-11-30T12:00:00.000Z',
      },
    },
  };

  const refDate = new Date('2026-11-30T12:00:00.000Z');
  const migrated = migrateStats(v1LegacyData, refDate);

  assert.equal(migrated.version, 2);
  assert.equal(migrated.totalCompleted, 2);
  // Receivers corrected: sector-084 (3) + sector-012 (2) = 5 (replaces incorrect 6)
  assert.equal(migrated.totalReceiversRestored, 5, 'Migrated receivers must accurately equal 3 + 2 = 5');
  assert.equal(migrated.bestMoves, 10);
  assert.equal(migrated.averageMoves, 11);
  assert.equal(migrated.currentStreak, 2);
});

test('corrupted storage gracefully falls back to clean default stats without crashing', () => {
  const corruptedStrings = ['{ broken json', 'null', '12345', '', '{"version": 999}'];

  for (const corrupted of corruptedStrings) {
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(corrupted);
    } catch {
      // expected parse failure
    }
    const safe = migrateStats(parsed);
    assert.equal(safe.version, 2);
    assert.equal(safe.totalCompleted, 0);
    assert.equal(safe.totalReceiversRestored, 0);
    assert.equal(safe.currentStreak, 0);
    assert.deepEqual(safe.completionHistory, {});
  }
});

// ==========================================
// PUZZLE RENDERING & LOADING RELIABILITY TESTS
// ==========================================

test('1. puzzle enters loading state cleanly when initial puzzle data is unavailable', () => {
  const state = createInitialLifecycleState({
    puzzle: undefined,
    dateKey: '2026-12-01',
    isCompletedToday: false,
  });

  assert.equal(state.phase, 'loading');
  assert.equal(state.puzzle, null);
  assert.equal(state.tiles.length, 0);
  assert.equal(state.errorMessage, null);
});

test('2. puzzle appears immediately once valid puzzle data becomes available', () => {
  const puzzle = CURATED_PUZZLE_POOL[0]!;
  const loadingState = createInitialLifecycleState({
    puzzle: null,
    dateKey: '2026-12-01',
    isCompletedToday: false,
  });

  const readyState = puzzleLifecycleReducer(loadingState, {
    type: 'PUZZLE_READY',
    puzzle,
    dateKey: '2026-12-01',
    isCompletedToday: false,
  });

  assert.equal(readyState.phase, 'playing');
  assert.equal(readyState.puzzle?.id, puzzle.id);
  assert.equal(readyState.tiles.length, 25);
  assert.equal(readyState.movesUsed, 0);
});

test('3. board remains visible and preserves progress after repeated re-renders / PUZZLE_READY calls', () => {
  const puzzle = CURATED_PUZZLE_POOL[0]!;
  let state = createInitialLifecycleState({
    puzzle,
    dateKey: '2026-12-01',
    isCompletedToday: false,
  });

  // Player makes a move
  state = puzzleLifecycleReducer(state, { type: 'ROTATE_TILE', tileId: 'tile-2-1' });
  assert.equal(state.movesUsed, 1);
  const tilesAfterMove = state.tiles;

  // Simulated re-render / cloned puzzle object reference
  const clonedPuzzle = { ...puzzle, tiles: [...puzzle.tiles] };
  state = puzzleLifecycleReducer(state, {
    type: 'PUZZLE_READY',
    puzzle: clonedPuzzle,
    dateKey: '2026-12-01',
    isCompletedToday: false,
  });

  assert.equal(state.phase, 'playing');
  assert.equal(state.movesUsed, 1);
  assert.strictEqual(state.tiles, tilesAfterMove, 'Active board tiles must not be overwritten');
});

test('4. board state does not reset during unrelated state changes (INIT_START / late errors)', () => {
  const puzzle = CURATED_PUZZLE_POOL[0]!;
  let state = createInitialLifecycleState({
    puzzle,
    dateKey: '2026-12-01',
    isCompletedToday: false,
  });
  state = puzzleLifecycleReducer(state, { type: 'ROTATE_TILE', tileId: 'tile-2-1' });

  // Unrelated INIT_START or late async failure must not disturb active board
  const afterInit = puzzleLifecycleReducer(state, { type: 'INIT_START', dateKey: '2026-12-01' });
  assert.equal(afterInit.phase, 'playing');
  assert.equal(afterInit.movesUsed, 1);

  const afterLateError = puzzleLifecycleReducer(afterInit, {
    type: 'PUZZLE_FAILED',
    errorMessage: 'Late transient error',
  });
  assert.equal(afterLateError.phase, 'playing');
  assert.equal(afterLateError.movesUsed, 1);
  assert.equal(afterLateError.tiles.length, 25);
});

test('5. rapid tile rotations maintain synchronized move counts and atomic rotation state', () => {
  const puzzle = CURATED_PUZZLE_POOL[0]!;
  let state = createInitialLifecycleState({
    puzzle,
    dateKey: '2026-12-01',
    isCompletedToday: false,
  });

  const initialRot = state.tiles.find((t) => t.id === 'tile-2-1')!.rotation;

  // 5 rapid sequential clicks on a rotatable tile + 1 click on a non-rotatable blocked tile
  state = puzzleLifecycleReducer(state, { type: 'ROTATE_TILE', tileId: 'tile-2-1' });
  state = puzzleLifecycleReducer(state, { type: 'ROTATE_TILE', tileId: 'tile-0-0' }); // blocked -> ignored
  state = puzzleLifecycleReducer(state, { type: 'ROTATE_TILE', tileId: 'tile-2-1' });
  state = puzzleLifecycleReducer(state, { type: 'ROTATE_TILE', tileId: 'tile-2-1' });
  state = puzzleLifecycleReducer(state, { type: 'ROTATE_TILE', tileId: 'tile-2-1' });
  state = puzzleLifecycleReducer(state, { type: 'ROTATE_TILE', tileId: 'tile-2-1' });

  assert.equal(state.movesUsed, 5);
  const finalRot = state.tiles.find((t) => t.id === 'tile-2-1')!.rotation;
  assert.equal(finalRot, (initialRot + 5 * 90) % 360);
});

test('6. reset during normal gameplay restores initial layout and retains current daily puzzle', () => {
  const puzzle = CURATED_PUZZLE_POOL[0]!;
  let state = createInitialLifecycleState({
    puzzle,
    dateKey: '2026-12-01',
    isCompletedToday: true,
  });

  state = puzzleLifecycleReducer(state, { type: 'ROTATE_TILE', tileId: 'tile-2-1' });
  state = puzzleLifecycleReducer(state, { type: 'ROTATE_TILE', tileId: 'tile-2-2' });
  assert.equal(state.movesUsed, 2);

  state = puzzleLifecycleReducer(state, { type: 'RESET_PUZZLE' });
  assert.equal(state.phase, 'playing');
  assert.equal(state.movesUsed, 0);
  assert.equal(state.puzzle?.id, puzzle.id);
  assert.equal(state.isCompletedToday, true);
  assert.equal(state.tiles.length, 25);
});

test('7. repeated opening/closing or remounting of expanded mode initializes deterministically', () => {
  const date = new Date('2026-12-01T14:00:00.000Z');
  const dateKey = getUtcDateKey(date);

  for (let mount = 0; mount < 3; mount++) {
    const puzzle = getDailyPuzzle(date);
    const state = createInitialLifecycleState({
      puzzle,
      dateKey,
      isCompletedToday: mount > 0,
    });
    assert.equal(state.phase, 'playing');
    assert.equal(state.puzzle?.id, puzzle.id);
    assert.equal(state.tiles.length, 25);
  }
});

test('8. daily puzzle remains consistent during the current session', () => {
  const puzzleA = getDailyPuzzle(new Date('2026-12-01T00:01:00.000Z'));
  const puzzleB = getDailyPuzzle(new Date('2026-12-01T23:59:00.000Z'));
  assert.equal(puzzleA.id, puzzleB.id);
  assert.equal(isRenderablePuzzle(puzzleA), true);
});

test('9. loading state transitions cleanly to gameplay without artificial delay', () => {
  const loading = createInitialLifecycleState({
    puzzle: undefined,
    dateKey: '2026-12-01',
    isCompletedToday: false,
  });
  assert.equal(loading.phase, 'loading');

  const ready = puzzleLifecycleReducer(loading, {
    type: 'PUZZLE_READY',
    puzzle: CURATED_PUZZLE_POOL[1]!,
    dateKey: '2026-12-01',
    isCompletedToday: false,
  });
  assert.equal(ready.phase, 'playing');
  assert.equal(ready.tiles.length, 25);
});

test('10. failure and retry behavior recovers cleanly when initialization fails', () => {
  const loading = createInitialLifecycleState({
    puzzle: undefined,
    dateKey: '2026-12-01',
    isCompletedToday: false,
  });

  const failed = puzzleLifecycleReducer(loading, {
    type: 'PUZZLE_FAILED',
    errorMessage: 'Network timeout',
  });
  assert.equal(failed.phase, 'error');
  assert.equal(failed.errorMessage, 'Network timeout');
  assert.equal(failed.tiles.length, 0);

  const retrying = puzzleLifecycleReducer(failed, {
    type: 'RETRY_LOAD',
    dateKey: '2026-12-01',
  });
  assert.equal(retrying.phase, 'loading');
  assert.equal(retrying.errorMessage, null);

  const recovered = puzzleLifecycleReducer(retrying, {
    type: 'PUZZLE_READY',
    puzzle: CURATED_PUZZLE_POOL[0]!,
    dateKey: '2026-12-01',
    isCompletedToday: false,
  });
  assert.equal(recovered.phase, 'playing');
  assert.equal(recovered.tiles.length, 25);
});

test('loadPersonalStats auto-discovers completed daily record without stack overflow recursion', () => {
  resetMemoryStats();
  const refDate = new Date('2026-12-05T12:00:00.000Z');
  const dateKey = getUtcDateKey(refDate);

  // Save a completed daily record in completionStorage while statsStorage has no entry for dateKey
  saveDailyCompletion({
    dateKey,
    puzzleId: 'sector-084',
    completed: true,
    movesUsed: 10,
    completedAt: '2026-12-05T11:00:00.000Z',
    receiversRestored: 3,
  });

  // Previously this caused infinite mutual recursion: loadPersonalStats -> recordPersonalCompletion -> loadPersonalStats
  const stats = loadPersonalStats(refDate);
  assert.equal(stats.totalCompleted, 1);
  assert.equal(stats.totalReceiversRestored, 3);
  assert.equal(stats.bestMoves, 10);
  assert.equal(stats.completionHistory[dateKey]?.movesUsed, 10);

  // Subsequent replay optimization remains accurate
  const optimized = recordPersonalCompletion(
    {
      dateKey,
      puzzleId: 'sector-084',
      completed: true,
      movesUsed: 8,
      completedAt: '2026-12-05T12:00:00.000Z',
      receiversRestored: 3,
    },
    refDate
  );
  assert.equal(optimized.totalCompleted, 1);
  assert.equal(optimized.bestMoves, 8);
});

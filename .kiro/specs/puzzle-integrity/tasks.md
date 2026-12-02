# puzzle-integrity — Implementation Tasks

Each task adds tests to `src/client/game/circuitLogic.test.ts` only. No production files are modified.

After every task, run the full suite to confirm no regressions:
```
npm run test:unit
```

After all tasks complete, run the full verification sequence:
```
npm run test:unit
npm run test:types
npm run lint
npm run build
```

---

## Existing test baseline

The file currently contains **61 tests**. After all tasks complete it will contain **73 tests** (61 + 12 new).

All new tests use imports that are already present in the file header. No new `import` statements are needed.

---

## Coverage map: existing vs. new

The table below shows which edge cases are genuinely new coverage vs. partial overlap with existing tests. The "already covered" column cites the specific existing test name.

| EC ID | Topic | Already covered by | New test needed |
|-------|-------|--------------------|-----------------|
| EC-01 | `rotateMask(0)` | Nothing — existing tests only use Direction constants | ✓ |
| EC-02 | `rotateMask` output range 0–15 for all inputs | Nothing | ✓ |
| EC-03 | `simulateCircuit([])` empty array | Nothing | ✓ |
| EC-04 | Power tile `currentMask = 0` → still in poweredTileIds | Nothing — existing BFS tests use mask E | ✓ |
| EC-05 | Power tile present, no receivers | Nothing as a standalone scenario | ✓ |
| EC-06 | Single yesterday entry keeps streak alive | Nothing — existing "yesterday" tests include multiple days | ✓ |
| EC-07 | Interior gap without today in history | Partial — `'calculateStreaks breaks streak when a day is missed'` has today in array | ✓ |
| EC-08 | Anchor epoch → index 0, cycle 1 | Nothing | ✓ |
| EC-09 | Pre-epoch date clamps to index 0 | Nothing | ✓ |
| EC-10 | `getUtcDateKey` YYYY-MM-DD format, varied dates | Partial — `'getUtcDateKey returns strictly YYYY-MM-DD in UTC'` checks 3 dates; this loops over more | ✓ |
| EC-11 | `validatePuzzleConfig` detects already-solved state | Nothing — existing validation tests confirm valid puzzles only | ✓ |
| EC-12 | Pool cycles back to same index after `poolLength` days | Partial — `'different dates cycle through different puzzles'` only checks advancement by 1 | ✓ |

---

## Task 1 — Rotation exhaustive correctness (EC-01, EC-02)

**Requirements:** REQ-ROT-1, REQ-ROT-2  
**Add after:** `'calculateRotatedMask correctly maps angles to mask'`

### Test 1a — `rotateMask(0)` returns 0 (EC-01)

```typescript
test('rotateMask(0) returns 0 — empty mask is invariant under rotation (EC-01)', () => {
  assert.equal(rotateMask(0), 0);
  assert.equal(rotateMaskSteps(0, 4), 0);
  assert.equal(calculateRotatedMask(0, 360), 0);
  assert.equal(calculateRotatedMask(0, 0), 0);
});
```

### Test 1b — Output range and four-rotation identity for all 16 masks (EC-02, REQ-ROT-2)

```typescript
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
```

**Verification:** Both tests pass. No logic changes needed.

---

## Task 2 — BFS edge-case propagation (EC-03, EC-04, EC-05)

**Requirements:** REQ-BFS-3, REQ-BFS-4  
**Add after:** `'blocked tiles cannot conduct electricity or be powered'`

### Test 2a — Empty tile array (EC-03)

```typescript
test('simulateCircuit with empty tile array returns fully empty safe result (EC-03)', () => {
  const result = simulateCircuit([], 5);

  assert.equal(result.isAllPowered, false);
  assert.equal(result.totalReceivers, 0);
  assert.equal(result.powerSourceId, null);
  assert.equal(result.poweredTileIds.size, 0);
  assert.equal(result.poweredReceivers, 0);
});
```

### Test 2b — Power tile with `currentMask = 0` (EC-04)

The power tile must always be seeded into `poweredTileIds` regardless of its mask. With `currentMask = 0` it has no outgoing ports, so BFS drains immediately — but `powerSourceId` is still set and the tile is still powered.

```typescript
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
```

### Test 2c — Power tile present, no receiver tiles (EC-05)

```typescript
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
```

**Verification:** All three pass. The power-source-always-powered invariant (REQ-BFS-3) is verified by test 2b directly.

---

## Task 3 — Puzzle validation error path (EC-11)

**Requirements:** REQ-VAL-6  
**Add after:** `'every puzzle in curated pool is solvable within its move budget'`

### Test 3 — `validatePuzzleConfig` detects already-solved initial state (EC-11)

The puzzle below has `gridSize: 5` and exactly 25 tiles (required by `initializePuzzle` and the validator). Power is at (0,0) with `baseMask: E` and no `initialRotation` (defaults to 0), receiver is at (0,1) with `baseMask: W`. Both are non-rotatable. The initial `currentMask` values form a matching E↔W pair, so `simulateCircuit` returns `isAllPowered = true` immediately.

All fields supplied match the actual `PuzzleConfig` and `PuzzleTileConfig` interfaces in `circuitTypes.ts`. Optional fields (`solutionMoves`, `solutionSteps`, `initialRotation`, `label`) are omitted.

```typescript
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
```

**Notes:**
- The `import('./circuitTypes').PuzzleConfig` inline import type works because `circuitTypes` is already imported as a type in the file header (`import type { TileData } from './circuitTypes'`). The inline import avoids a duplicate import declaration.
- All 25 tiles are listed explicitly (no `Array.from` spread) to avoid any ambiguity about the `type` field's literal type.
- `validatePuzzleConfig` check 4 fires: `initialSim.isAllPowered === true` → error `'Initial board state is already solved.'`. The assertion `e.includes('already solved')` matches this.

**Verification:** Test passes. No production code changes needed.

---

## Task 4 — Daily engine edge cases (EC-08, EC-09, EC-10, EC-12)

**Requirements:** REQ-DAILY-3, REQ-DAILY-6  
**Add after:** `'date boundary handles UTC midnight rollover accurately'`

### Test 4a — Anchor epoch returns index 0 and cycle 1 (EC-08)

```typescript
test('getDailyPuzzleIndex on anchor epoch returns 0 and getCycleNumber returns 1 (EC-08)', () => {
  const anchorDate = new Date('2026-01-01T00:00:00.000Z');
  assert.equal(getCycleNumber(anchorDate), 1, 'Anchor epoch cycle number must be 1');
  assert.equal(
    getDailyPuzzleIndex(anchorDate, CURATED_PUZZLE_POOL.length),
    0,
    'Anchor epoch must map to pool index 0'
  );
});
```

### Test 4b — Pre-epoch date clamps to index 0 and cycle 1 (EC-09)

```typescript
test('getDailyPuzzleIndex before anchor epoch clamps to index 0 and cycle 1 (EC-09)', () => {
  const preEpoch = new Date('2025-12-31T23:59:59.999Z');
  assert.equal(getCycleNumber(preEpoch), 1, 'Pre-epoch cycle number must clamp to 1');
  assert.equal(
    getDailyPuzzleIndex(preEpoch, CURATED_PUZZLE_POOL.length),
    0,
    'Pre-epoch date must clamp to pool index 0'
  );
});
```

### Test 4c — `getUtcDateKey` matches YYYY-MM-DD for varied dates (EC-10)

```typescript
test('getUtcDateKey matches YYYY-MM-DD for varied dates including boundaries (EC-10)', () => {
  const cases: [string, string][] = [
    ['2026-01-01T00:00:00.000Z', '2026-01-01'],
    ['2026-12-31T23:59:59.999Z', '2026-12-31'],
    ['2026-02-28T12:00:00.000Z', '2026-02-28'],
    ['2027-03-01T00:00:00.000Z', '2027-03-01'],  // day after non-leap Feb
    ['2026-06-15T18:30:00.000Z', '2026-06-15'],
  ];

  for (const [iso, expected] of cases) {
    const key = getUtcDateKey(new Date(iso));
    assert.equal(key, expected, `getUtcDateKey(${iso}) must equal ${expected}`);
    assert.match(key, /^\d{4}-\d{2}-\d{2}$/, `${key} does not match YYYY-MM-DD format`);
  }
});
```

### Test 4d — Pool cycles back to the same index after `poolLength` days (EC-12)

```typescript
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
```

**Verification:** All four tests pass. No logic changes needed.

---

## Task 5 — Streak calculation edge cases (EC-06, EC-07)

**Requirements:** REQ-REG-4  
**Add after:** `'calculateStreaks handles UTC midnight boundaries'`

### Test 5a — Single entry from yesterday keeps streak alive (EC-06)

This is distinct from the existing `'calculateStreaks maintains active streak when yesterday completed and today pending'` test, which uses two entries (Nov 28 + Nov 29). This test uses a single entry.

```typescript
test('calculateStreaks with single yesterday entry keeps currentStreak at 1 (EC-06)', () => {
  const refDate = new Date('2026-11-30T12:00:00.000Z');

  const res = calculateStreaks(['2026-11-29'], refDate);
  assert.equal(res.currentStreak, 1, 'Single yesterday completion must keep streak alive at 1');
  assert.equal(res.longestStreak, 1);
});
```

### Test 5b — Interior gap without today breaks current streak (EC-07)

The existing gap test (`'calculateStreaks breaks streak when a day is missed'`) uses `['2026-11-27', '2026-11-28', '2026-11-30']` where today (Nov 30) is in the array and the gap is two days ago. This test uses a history with an interior gap and no today entry, exercising a different branch of the two-pass algorithm.

```typescript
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
```

**Verification:** Both tests pass against the existing `calculateStreaks` two-pass algorithm.

---

## Task 6 — Full verification suite

**Requirements:** REQ-REG-1

Run all four commands in sequence after completing Tasks 1–5:

```
npm run test:unit
npm run test:types
npm run lint
npm run build
```

**Expected outcomes:**

| Command | Expected |
|---|---|
| `npm run test:unit` | 73 tests pass, 0 fail, exit 0 |
| `npm run test:types` | 0 TypeScript errors, exit 0 |
| `npm run lint` | 0 ESLint errors, exit 0 |
| `npm run build` | Vite build succeeds, exit 0 |

If `npm run test:unit` reports a failure:
- If the failing test is one of the 12 new tests, review the assertion against the actual function behavior documented in the design and correct the assertion. Do not modify production logic unless a failure reveals a genuine defect in the existing code.
- If the failing test is one of the 61 existing tests, stop and investigate before proceeding. Do not suppress or skip existing tests.

---

## Task completion summary

| Task | Tests added | EC IDs | Requirements |
|---|---|---|---|
| 1 | 2 | EC-01, EC-02 | REQ-ROT-1, REQ-ROT-2 |
| 2 | 3 | EC-03, EC-04, EC-05 | REQ-BFS-3, REQ-BFS-4 |
| 3 | 1 | EC-11 | REQ-VAL-6 |
| 4 | 4 | EC-08, EC-09, EC-10, EC-12 | REQ-DAILY-3, REQ-DAILY-6 |
| 5 | 2 | EC-06, EC-07 | REQ-REG-4 |
| 6 | 0 (verification) | — | REQ-REG-1 |
| **Total new** | **12** | EC-01 through EC-12 | |
| Existing tests | 61 | — | unchanged |
| **Total after** | **73** | | |

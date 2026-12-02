# puzzle-integrity — Technical Design

## 1. Architecture Overview

The game is divided into three layers. All changes in this spec touch only the test layer; no production files are modified.

```
┌─────────────────────────────────────────────────────────┐
│  UI Layer (React components — out of scope)              │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│  Logic Layer                                             │
│  ┌────────────────┐  ┌──────────────┐  ┌────────────┐   │
│  │ circuitLogic   │  │ puzzleLife   │  │ shared/    │   │
│  │ rotateMask     │  │ cycle reducer│  │ community  │   │
│  │ simulateCircuit│  │ isRenderable │  │ getCycleNum│   │
│  └───────┬────────┘  └──────────────┘  └────────────┘   │
│          │                                               │
│  ┌────────────────┐  ┌──────────────┐  ┌────────────┐   │
│  │ puzzleData     │  │ dailyEngine  │  │ completion │   │
│  │ initializePuzzle│ │ getDailyPuzz │  │ Storage    │   │
│  └────────────────┘  └──────────────┘  └────────────┘   │
│                                                          │
│  ┌────────────────┐  ┌──────────────────────────────┐   │
│  │ puzzlePool     │  │ statsStorage                 │   │
│  │ CURATED_POOL   │  │ calculateStreaks, migrate    │   │
│  └────────────────┘  └──────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│  Server Layer                                            │
│  api.ts → POST /community/contribute                     │
│    hSetNX (atomic dedup) → incrBy → rollback on failure  │
│  Redis keys:                                             │
│    patchwork:campaign:{dateKey}:repairs                  │
│    patchwork:campaign:{dateKey}:contributors             │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│  Test Layer                                              │
│  src/client/game/circuitLogic.test.ts                    │
│    61 existing tests (unchanged)                         │
│    + 12 new tests from this spec                         │
│    = 73 tests total after implementation                 │
└─────────────────────────────────────────────────────────┘
```

---

## 2. Existing vs. New Test Coverage

### What the 61 existing tests already cover

The following areas have solid existing coverage and require **no additional tests**:

| Area | Existing tests |
|---|---|
| `rotateMask` — cardinal directions and named combos | `'rotateMask rotates 90 degrees clockwise accurately'` |
| `rotateMaskSteps` — steps 0-4 on N | `'rotateMaskSteps rotates multi-step accurately'` |
| `calculateRotatedMask` — 0°/90°/180°/270°/360° on N | `'calculateRotatedMask correctly maps angles to mask'` |
| BFS — reciprocal port requirement, mismatch, activePorts | `'electricity only flows through matching reciprocal ports'` |
| BFS — blocked tile gate | `'blocked tiles cannot conduct electricity or be powered'` |
| BFS — DAILY_PUZZLE not pre-solved | `'unsolved initial puzzle does not start already solved'` |
| Fixed-tile isRotatable constraint | `'fixed tiles cannot have rotatable state'` |
| 15-move and 8-move solution sequences | two solution tests |
| `getUtcDateKey` — three known dates | `'getUtcDateKey generates consistent UTC YYYY-MM-DD keys'` |
| Same-date determinism | `'same date produces the exact same puzzle deterministically'` |
| Consecutive dates advance index | `'different dates cycle through different puzzles'` |
| UTC midnight rollover | `'date boundary handles UTC midnight rollover accurately'` |
| All 5 curated puzzles pass validation | `'every puzzle in the curated pool passes structural validation'` |
| Metadata/pool sync (id, moveLimit, receiverCount) | (same test) |
| All 5 curated puzzles solvable at 0° orientation | `'every puzzle in curated pool is solvable within its move budget'` |
| Reset retains puzzle reference | `'reset retains the current daily puzzle and does not switch puzzles'` |
| Completion storage write/read | `'completion storage records and retrieves daily records'` |
| Milestone tiers, clamping, default goal | `'calculateMilestone returns correct tiers and clamps percent at 100%'` |
| `getUtcDateKey` YYYY-MM-DD format, two boundary dates | `'getUtcDateKey returns strictly YYYY-MM-DD in UTC'` |
| Duplicate prevention (in-memory simulation) | `'duplicate prevention prevents duplicate increments…'` |
| Board isolation across sessions | `'individual board state remains completely isolated…'` |
| hSetNX rollback on incrBy failure | `'hSetNX rollback on incrBy failure prevents permanent contributor lockout'` |
| Idempotent retry | `'idempotent retry after uncertain response does not double increment'` |
| Concurrent duplicate → exactly one increment | `'concurrent duplicate requests from same contributor…'` |
| Self-healing counter reconciliation | `'self-healing consistency reconciles drifted counter…'` |
| Payload validation (puzzle ID, moves, token, date) | `'payload validation rejects invalid puzzle IDs…'` |
| Username vs. client token precedence | `'authenticated username takes absolute precedence…'` |
| Share text formatting (optimal, over-par) | two share tests |
| Clipboard fallback, AbortError | two share tests |
| `parseUtcDateKey` | one test |
| `calculateStreaks` — today, consecutive days, yesterday-only, gap, midnight, dedup | five streak tests |
| Personal stats (completions, replays, community contribution) | multiple stats tests |
| Milestone tiers | `'calculateMilestone correctly triggers celebration tiers above zero'` |
| Receiver count resolution (2 receivers, 3 receivers) | two receiver tests |
| Receiver count not double-counted | one test |
| Local victory / community failure separation | one test |
| Confirmed contribution idempotency | one test |
| Duplicate response doesn't inflate stats | one test |
| Moves replay sequence | two tests |
| v1→v2 migration | one test |
| Corrupted storage fallback | one test |
| Lifecycle — loading/playing/won/error/reset/retry (10 numbered tests) | ten lifecycle tests |
| `loadPersonalStats` auto-discovery | one test |

### What the 12 new tests add (EC-01 through EC-12)

| ID | What it covers | Why it isn't covered already |
|---|---|---|
| EC-01 | `rotateMask(0)` = 0 | Existing tests only use `N`, `E`, `S`, `W` and named combos |
| EC-02 | `rotateMask(m)` ∈ {0…15} for all m ∈ {0…15} | Existing tests cover specific named direction combos, not all 16 values |
| EC-03 | `simulateCircuit([], 5)` — empty array | No existing test passes an empty tile array |
| EC-04 | Power tile with `currentMask = 0` — still in `poweredTileIds`, `powerSourceId` set | Existing BFS tests always use power tile with `currentMask = E`; this tests the zero-mask edge case explicitly called out in REQ-BFS-3 |
| EC-05 | Power tile present, no receivers — `isAllPowered = false`, `totalReceivers = 0` | Existing no-receiver tests are covered by EC-04 above, but as a distinct scenario; the original EC-04 from the first draft was merged here |
| EC-06 | `calculateStreaks` — single entry from yesterday only | Existing tests use yesterday + prior days; this isolates the single-yesterday case |
| EC-07 | `calculateStreaks` — interior gap without today | Existing gap test has today in the array; this tests a gap in a past run without today present |
| EC-08 | `getDailyPuzzleIndex` on anchor epoch returns 0, `getCycleNumber` = 1 | No existing test uses the anchor date |
| EC-09 | `getDailyPuzzleIndex` on pre-epoch date clamps to 0 | No existing test uses a pre-epoch date |
| EC-10 | `getUtcDateKey` matches YYYY-MM-DD for varied dates including leap-year-adjacent | Existing test checks 3 specific dates; this loops over a wider set |
| EC-11 | `validatePuzzleConfig` returns `isValid = false` for already-solved initial state | Existing validation tests only confirm valid puzzles pass |
| EC-12 | Puzzle pool returns to same index after exactly `poolLength` days | Existing consecutive-day test checks advancement by 1; this tests the full cycle wrap |

---

## 3. Circuit Rotation Design

### Source functions

| Function | File | Expression |
|---|---|---|
| `rotateMask` | `circuitLogic.ts` | `((mask & 7) << 1) \| ((mask & 8) >> 3)` |
| `rotateMaskSteps` | `circuitLogic.ts` | Applies `rotateMask` N times after normalising steps mod 4 |
| `calculateRotatedMask` | `circuitLogic.ts` | `Math.floor(rotation / 90) % 4` → delegates to `rotateMaskSteps` |

### Correctness analysis

The bitmask bit weights (N=1, E=2, S=4, W=8) are intentionally consecutive powers of 2, allowing a simple left-shift to rotate clockwise. `((mask & 7) << 1)` moves N (bit 0) → E (bit 1), E (bit 1) → S (bit 2), S (bit 2) → W (bit 3). `((mask & 8) >> 3)` wraps W (bit 3) back to N (bit 0). The four-rotation identity follows directly: each application cycles bits by one position in a 4-bit ring. When `mask = 0` there are no bits to shift, so the result is 0 — this is the EC-01 case.

**Property enumeration approach**: EC-01 and EC-02 exhaust all 16 mask values using a `for` loop inside a single test, using `node:assert` with a descriptive message per iteration. No external property-testing library is needed.

### Fixed-tile enforcement path

`isRotatable` is set at initialization time in `initializePuzzle` (from `PuzzleTileConfig.isRotatable ?? false`). The reducer enforces it at the action-dispatch boundary:

```typescript
// puzzleLifecycle.ts – ROTATE_TILE case
const targetTile = state.tiles[tileIndex];
if (!targetTile || !targetTile.isRotatable) return state;
```

No changes to these files are needed. The existing lifecycle test `'5. rapid tile rotations…'` already covers the non-rotatable rejection path.

---

## 4. Electrical Propagation Design

### BFS entry path and empty-array behaviour

`simulateCircuit` iterates the `tiles` array to build `grid[row][col]`, locate `powerTile`, and count `totalReceivers`. When `tiles` is empty, all three variables remain at their initial values (`null`, `null`, `0`). The function reaches the early-return guard:

```typescript
if (!powerTile) {
  return {
    poweredTileIds,     // empty Set
    activePorts,        // empty Map
    poweredReceivers: 0,
    totalReceivers,     // 0
    isAllPowered: false,
    powerSourceId: null,
  };
}
```

EC-03 (empty array) verifies this exact path. EC-04 (power tile with `currentMask = 0`) bypasses this guard: the power tile is found, seeded into `poweredTileIds`, and placed on the queue. Since its mask is 0, no outgoing port checks fire and the queue drains immediately with only the power tile powered.

### Power-source seeding (REQ-BFS-3)

```typescript
// Always powered, regardless of mask
poweredTileIds.add(powerTile.id);
activePorts.set(powerTile.id, 0);
queue.push(powerTile);
```

The power tile is added to `poweredTileIds` unconditionally before the loop starts. Its `activePorts` entry begins at 0 and accumulates bits only when successful connections fire. A power tile with `currentMask = 0` remains in `poweredTileIds` with an `activePorts` entry of 0.

### Blocked tile gate (REQ-BFS-2)

```typescript
if (neighbor && neighbor.type !== 'empty' && neighbor.type !== 'blocked') {
```

The type check is a first-class gate that fires before the mask check. A blocked tile with matching ports is still excluded.

---

## 5. Puzzle Validation Design

### `PuzzleConfig` type (actual fields)

From `circuitTypes.ts`:
```typescript
interface PuzzleConfig {
  id: string;
  name: string;
  sector: string;
  difficulty: Difficulty;   // 'EASY' | 'NORMAL' | 'HARD'
  moveLimit: number;
  gridSize: number;
  tiles: PuzzleTileConfig[];
  solutionMoves?: number;   // optional
  solutionSteps?: Array<{ id: string; targetDeg: number }>;  // optional
}
```

`PuzzleTileConfig`:
```typescript
interface PuzzleTileConfig {
  row: number; col: number; type: TileType;
  baseMask: number;
  initialRotation?: number;  // optional — defaults to 0 in initializePuzzle
  isRotatable?: boolean;     // optional — defaults to false
  label?: string;            // optional
}
```

The EC-11 test (already-solved initial state) must supply all required fields of `PuzzleConfig`: `id`, `name`, `sector`, `difficulty`, `moveLimit`, `gridSize`, `tiles`. It must supply all required fields of each `PuzzleTileConfig`: `row`, `col`, `type`, `baseMask`. Optional fields (`initialRotation`, `isRotatable`, `label`, `solutionMoves`, `solutionSteps`) may be omitted.

The test uses `import type { PuzzleConfig } from './circuitTypes'` — this import is **already present** in the test file header, so no new import is needed.

### Solvability definition

The validation logic forces all rotatable tiles to `rotation = 0 / currentMask = baseMask` and runs `simulateCircuit`. For the already-solved test puzzle, the power and receiver are non-rotatable and already in a matching position, so `initializePuzzle` produces a grid that is immediately solved at `initialRotation = 0`.

### `validatePuzzleConfig` check order

The validator runs checks in this order:
1. `id` and `sector` present
2. `gridSize === 5`
3. Exactly one `power` tile, non-rotatable
4. At least one `receiver`, none rotatable
5. No blocked tile is rotatable
6. **Initial board not solved** (`initialSim.isAllPowered === false`) — this is the check EC-11 triggers
7. Solved state at 0° powers all receivers
8. `moveLimit >= solutionMoves` (if set)

The already-solved test puzzle also fails check 7 (the 0°-state check would succeed, which is not an error — but check 6 fires first and sets `isValid = false`). The error message text is `'Initial board state is already solved.'` — the assertion `e.includes('already solved')` matches this correctly.

---

## 6. Daily Challenge Design

### Determinism model

```
ANCHOR_EPOCH_UTC_MS = Date.UTC(2026, 0, 1)  // 2026-01-01 00:00:00 UTC

getCycleNumber(d):
  currentUtcDay = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
  diffDays = floor((currentUtcDay - ANCHOR_EPOCH_UTC_MS) / MS_PER_DAY)
  return max(1, diffDays + 1)

getDailyPuzzleIndex(d, poolLength):
  cycle = getCycleNumber(d)
  return ((cycle - 1) % poolLength + poolLength) % poolLength
```

UTC components (`getUTCFullYear`, `getUTCMonth`, `getUTCDate`) are used throughout, so the result is timezone-independent.

**Pre-epoch clamping**: `Math.max(1, diffDays + 1)` ensures dates before the anchor return cycle 1, which maps to index 0.

**Full-cycle test (EC-12)**: `getDailyPuzzleIndex(startDate + poolLen * MS_PER_DAY, poolLen)` must equal `getDailyPuzzleIndex(startDate, poolLen)`. Since `cycle` advances by 1 per day, adding `poolLen` days advances the cycle by `poolLen`, and `(cycle - 1 + poolLen) % poolLen === (cycle - 1) % poolLen`.

---

## 7. Community Integrity Design

### Redis key structure

```
patchwork:campaign:{dateKey}:repairs       STRING  integer repair counter
patchwork:campaign:{dateKey}:contributors  HASH    field: "user:{name}" or "anon:{token}" → ISO timestamp
```

### Atomic deduplication protocol (server)

```
hSetNX(contributorsKey, contributorId, timestamp)
  → returns 1 (first contribution):
      incrBy(repairsKey, 1)
        → success: respond { status: 'success', contributed: true }
        → failure: hDel(contributorsKey, contributorId), rethrow
  → returns 0 (already contributed):
      respond { status: 'already_contributed', contributed: false, duplicate: true }
```

The `hSetNX` operation is atomic at the Redis level. All community integrity tests simulate this protocol in-process using a plain `Map` and a numeric counter, mirroring the pattern already established by the 61 existing community tests. No new patterns are introduced.

---

## 8. Test Strategy

### Test file

All 12 new tests are added to the existing `src/client/game/circuitLogic.test.ts`. This file already imports all relevant modules (`circuitLogic`, `circuitTypes`, `puzzleData`, `puzzlePool`, `puzzleValidation`, `dailyEngine`, `shared/community`, `statsStorage`, `completionStorage`, `puzzleLifecycle`) and uses `node:test` / `node:assert/strict`.

No new imports are required for any of the 12 tests.

### Test counts

| State | Count |
|---|---|
| Existing tests (before this spec) | 61 |
| New tests added by this spec | 12 |
| Total after implementation | 73 |

### Verification commands (in order)

```
npm run test:unit    # node:test runner — catches assertion failures
npm run test:types   # tsc --build — catches type errors in test code
npm run lint         # eslint — catches style violations
npm run build        # vite build — full production build smoke test
```

All four commands must exit 0 after implementation.

### Test independence

Each of the 12 new test blocks constructs its own inputs from scratch. None shares mutable state with other tests or with the existing 61 tests (community tests use fresh local `Map` and counter variables; BFS tests use inline tile literals; streak tests pass `refDate` explicitly).

---

## 9. Files Changed

| File | Change type | Scope |
|---|---|---|
| `src/client/game/circuitLogic.test.ts` | Add tests | 12 new test blocks (EC-01 through EC-12) |
| No logic files | No change | All requirements are already satisfied by the existing implementation |

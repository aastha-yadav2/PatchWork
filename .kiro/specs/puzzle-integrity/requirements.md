# puzzle-integrity — Requirements

## Overview

PATCHWORK is a daily circuit-repair puzzle game that runs on Reddit's Devvit platform. Players rotate wire tiles on a 5×5 grid to connect a single power source to all receiver nodes within a move budget. The game maintains personal statistics in localStorage and aggregates community completions in Redis.

This spec defines verifiable requirements for five integrity domains: circuit mechanics, electrical propagation, puzzle validity, the daily challenge engine, and community contribution safety. It also sets regression-protection rules that all implementation work must satisfy.

---

## 1. Circuit Rotation

### Background

Every tile stores a `baseMask` (4-bit connection mask at 0° orientation) and a `currentMask` (the mask after applying `rotation`). Rotation is always clockwise in 90° increments. The bitmask bit weights are: N = 1, E = 2, S = 4, W = 8.

The core primitive is `rotateMask(mask)` in `circuitLogic.ts`:
```
((mask & 7) << 1) | ((mask & 8) >> 3)
```
This shifts bits 0-2 left by one (N→E, E→S, S→W) and wraps bit 3 (W) back to bit 0 (N).

### REQ-ROT-1 — Single-step mapping
`rotateMask` must map each cardinal direction to the next clockwise direction.

**Acceptance criteria:**
- `rotateMask(N)` = E
- `rotateMask(E)` = S
- `rotateMask(S)` = W
- `rotateMask(W)` = N
- `rotateMask(N | E)` = E | S
- `rotateMask(N | S)` = E | W (straight wire rotated 90° becomes horizontal)
- `rotateMask(N | E | S | W)` = N | E | S | W (four-way tile is invariant)

### REQ-ROT-2 — Four-rotation identity
Applying `rotateMask` four times to any mask must return the original mask.

**Acceptance criteria:**
- For every mask value in {0 … 15}: `rotateMask(rotateMask(rotateMask(rotateMask(m))))` = m
- Equivalently, `rotateMaskSteps(m, 4)` = m for all m in {0 … 15}
- Equivalently, `calculateRotatedMask(baseMask, 360)` = `calculateRotatedMask(baseMask, 0)` for all baseMask values

### REQ-ROT-3 — Degree-to-step conversion
`calculateRotatedMask(baseMask, rotation)` must correctly convert a rotation in degrees to the number of 90° steps before delegating to `rotateMaskSteps`.

**Acceptance criteria:**
- `calculateRotatedMask(N, 0)` = N
- `calculateRotatedMask(N, 90)` = E
- `calculateRotatedMask(N, 180)` = S
- `calculateRotatedMask(N, 270)` = W
- `calculateRotatedMask(N, 360)` = N (360 treated as 0 steps)

### REQ-ROT-4 — Fixed tiles cannot rotate
Tiles of type `power`, `receiver`, or `blocked` must have `isRotatable = false`. The reducer's `ROTATE_TILE` action must skip any tile where `isRotatable` is false.

**Acceptance criteria:**
- After `initializePuzzle`, every `power`, `receiver`, and `blocked` tile has `isRotatable = false`
- Dispatching `ROTATE_TILE` with the ID of a non-rotatable tile leaves the tile state unchanged
- `movesUsed` is not incremented when a rotation is rejected

---

## 2. Electrical Propagation

### Background

`simulateCircuit(tiles, gridSize)` runs a BFS from the single `power` tile. Electricity flows into a neighbour only when both: (a) the current tile has a port facing the neighbour, and (b) the neighbour has a reciprocal port facing back. `blocked` tiles are explicitly excluded from traversal regardless of their mask. When no `power` tile is present in the array the function returns a fully-empty result with `powerSourceId = null`.

### REQ-BFS-1 — Reciprocal port requirement
Electricity must not flow unless both the source tile's `currentMask` has a bit set in the outgoing direction AND the neighbour's `currentMask` has the complementary bit set.

**Acceptance criteria:**
- Given power at (0,0) with mask E and receiver at (0,1) with mask W: `isAllPowered = true`, `poweredReceivers = 1`
- Given power at (0,0) with mask E and receiver at (0,1) with mask S (no reciprocal W port): `isAllPowered = false`, `poweredReceivers = 0`, receiver is not in `poweredTileIds`
- The receiver's tile ID is absent from `poweredTileIds` when ports do not match

### REQ-BFS-2 — Blocked tiles never conduct
Tiles of type `blocked` must be excluded from BFS traversal and must never appear in `poweredTileIds`, even if their `currentMask` has matching ports with an adjacent powered tile.

**Acceptance criteria:**
- Given power→blocked→receiver in a row, all with matching masks: `isAllPowered = false`
- The blocked tile ID is absent from `poweredTileIds`
- The receiver behind the blocked tile is absent from `poweredTileIds`

### REQ-BFS-3 — Power source always powered
The `power` tile must always be in `poweredTileIds` and `powerSourceId` must equal its tile ID, regardless of its mask value. This holds even when `currentMask = 0` (no outgoing ports).

**Acceptance criteria:**
- `powerSourceId` equals the ID of the single `power` tile in the input
- The power tile ID is in `poweredTileIds`
- When the power tile has `currentMask = 0`, it is still in `poweredTileIds`, `powerSourceId` is still set, and `isAllPowered` is `false`

### REQ-BFS-4 — `isAllPowered` requires at least one receiver and all powered
`isAllPowered` must be `false` when `totalReceivers = 0` and when `poweredReceivers < totalReceivers`.

**Acceptance criteria:**
- Empty tile array: `isAllPowered = false`, `totalReceivers = 0`, `powerSourceId = null`, `poweredTileIds` is empty
- Power tile present, no receiver tiles: `isAllPowered = false`, `totalReceivers = 0`, `powerSourceId` set
- One receiver unpowered out of two total: `isAllPowered = false`
- All receivers powered: `isAllPowered = true`

### REQ-BFS-5 — `activePorts` correctly tracks conducting ports
`activePorts.get(tileId)` must be a bitmask of only the ports that are actively conducting electricity on that tile.

**Acceptance criteria:**
- For a powered straight wire (N|S mask) conducting only northward, the S bit is 0 in its `activePorts` entry
- For the power source, its outgoing active port bit matches the direction of the connected wire

---

## 3. Puzzle Validation

### Background

`validatePuzzleConfig` in `puzzleValidation.ts` runs at test time. `isRenderablePuzzle` in `puzzleLifecycle.ts` runs at runtime before displaying any puzzle.

The curated pool (`CURATED_PUZZLE_POOL` in `puzzlePool.ts`) contains 5 puzzle definitions. The win condition for every puzzle is defined as: all rotatable tiles at `rotation = 0` (i.e., `currentMask = baseMask`).

### REQ-VAL-1 — All curated puzzles pass structural validation
Every puzzle in `CURATED_PUZZLE_POOL` must pass `validatePuzzleConfig` with no errors.

**Acceptance criteria:**
- `validatePuzzleConfig(puzzle).isValid` is `true` for all 5 puzzles
- `puzzleId` and `sector` are non-empty strings
- `gridSize === 5`, `tiles.length === 25`
- Exactly one `power` tile, at least one `receiver` tile
- All `power`, `receiver`, and `blocked` tiles have `isRotatable = false`

### REQ-VAL-2 — Curated pool metadata stays in sync with full definitions
`CURATED_PUZZLE_METADATA` (in `shared/community.ts`) and `CURATED_PUZZLE_POOL` (in `puzzlePool.ts`) must have equal length and identical `id`, `moveLimit`, and `receiverCount` at every index.

**Acceptance criteria:**
- `CURATED_PUZZLE_METADATA.length === CURATED_PUZZLE_POOL.length`
- For each index i: `CURATED_PUZZLE_METADATA[i].id === CURATED_PUZZLE_POOL[i].id`
- For each index i: `CURATED_PUZZLE_METADATA[i].moveLimit === CURATED_PUZZLE_POOL[i].moveLimit`
- For each index i: `CURATED_PUZZLE_METADATA[i].receiverCount === count of receiver tiles in CURATED_PUZZLE_POOL[i]`

### REQ-VAL-3 — Every curated puzzle is solvable at target orientation
When all rotatable tiles of a curated puzzle are set to `rotation = 0` / `currentMask = baseMask`, `simulateCircuit` must return `isAllPowered = true`.

**Acceptance criteria:**
- For all 5 puzzles in `CURATED_PUZZLE_POOL`: constructing the solved tile array and running `simulateCircuit` returns `isAllPowered = true` and `poweredReceivers === totalReceivers`

### REQ-VAL-4 — No curated puzzle starts already solved
The initial tile state produced by `initializePuzzle(puzzle)` must not immediately satisfy `isAllPowered = true`.

**Acceptance criteria:**
- For all 5 puzzles: `simulateCircuit(initializePuzzle(puzzle), 5).isAllPowered` is `false`

### REQ-VAL-5 — Move budgets are consistent with verified solution moves
`puzzle.moveLimit` must be greater than or equal to `puzzle.solutionMoves` for every puzzle that has `solutionMoves` set.

**Acceptance criteria:**
- For all puzzles where `solutionMoves` is defined: `moveLimit >= solutionMoves`
- Current pool: sector-084 (24 ≥ 8), sector-012 (16 ≥ 6), sector-067 (18 ≥ 7), sector-145 (24 ≥ 9), sector-219 (28 ≥ 13)

### REQ-VAL-6 — `validatePuzzleConfig` correctly detects already-solved initial states
When handed a puzzle whose initial tile layout already satisfies `isAllPowered = true` (no scrambling), `validatePuzzleConfig` must return `isValid = false` with an error message containing the string `'already solved'`.

**Acceptance criteria:**
- A puzzle with power→receiver in direct adjacency at their base orientation reports `isValid = false`
- `errors` array contains at least one entry with `'already solved'`

---

## 4. Daily Challenge

### Background

`getCycleNumber(date)` in `shared/community.ts` computes a 1-indexed day count from `ANCHOR_EPOCH_UTC_MS` (2026-01-01 UTC). `getDailyPuzzleIndex(date, poolLength)` maps that cycle to a pool index via `((cycle - 1) % poolLength + poolLength) % poolLength`. `getDailyPuzzle(date, pool)` returns the full `PuzzleConfig`. All computations use UTC date components exclusively.

### REQ-DAILY-1 — Puzzle selection is deterministic per UTC date
Any two calls to `getDailyPuzzle(d)` with the same date `d`, regardless of local timezone or time within the day, must return the same puzzle ID.

**Acceptance criteria:**
- `getDailyPuzzle(new Date('2026-11-24T05:00:00Z')).id === getDailyPuzzle(new Date('2026-11-24T22:30:00Z')).id`
- `getUtcDateKey(new Date('2026-11-24T12:00:00Z'))` returns `'2026-11-24'`

### REQ-DAILY-2 — UTC midnight rollover advances puzzle correctly
At exactly UTC midnight, `getUtcDateKey` must return the new date and `getCycleNumber` must advance by exactly 1.

**Acceptance criteria:**
- `getUtcDateKey(new Date('2026-11-24T23:59:59.999Z'))` = `'2026-11-24'`
- `getUtcDateKey(new Date('2026-11-25T00:00:00.000Z'))` = `'2026-11-25'`
- `getCycleNumber(new Date('2026-11-25T00:00:00.000Z'))` = `getCycleNumber(new Date('2026-11-24T23:59:59.999Z')) + 1`
- `getDailyPuzzle(new Date('2026-11-24T23:59:59.999Z')).id !== getDailyPuzzle(new Date('2026-11-25T00:00:00.000Z')).id`

### REQ-DAILY-3 — Puzzle cycles correctly through the full pool
Consecutive dates advance the pool index by 1, wrapping at the pool boundary.

**Acceptance criteria:**
- For consecutive dates d1 and d2: `getDailyPuzzleIndex(d2, 5) === (getDailyPuzzleIndex(d1, 5) + 1) % 5`
- After 5 consecutive days, the sequence returns to the same puzzle as day 1

### REQ-DAILY-4 — Reset does not change the current daily puzzle
The reducer's `RESET_PUZZLE` action must reinitialize tile state from `initializePuzzle(state.puzzle)` without replacing `state.puzzle` with a different puzzle.

**Acceptance criteria:**
- After `RESET_PUZZLE`, `state.puzzle.id` is unchanged
- `state.tiles` is re-initialized to the scrambled initial state (same as game start)
- `state.movesUsed` resets to 0
- `state.isCompletedToday` is preserved (not reset)

### REQ-DAILY-5 — Active board is preserved on redundant initialization
If the lifecycle is already in `playing`, `won`, or `lost` state for a given `dateKey` and puzzle ID, dispatching `PUZZLE_READY` with the same puzzle must not reset the tile state or move count.

**Acceptance criteria:**
- Dispatching `PUZZLE_READY` with the same puzzle ID and dateKey while already playing returns the existing state unchanged

### REQ-DAILY-6 — Pre-epoch dates clamp to pool index 0
Dates before `ANCHOR_EPOCH_UTC_MS` (2026-01-01) produce a cycle number of 1 and therefore map to pool index 0.

**Acceptance criteria:**
- `getCycleNumber(new Date('2025-12-31T23:59:59.999Z'))` = 1
- `getDailyPuzzleIndex(new Date('2025-12-31T23:59:59.999Z'), 5)` = 0

---

## 5. Community Integrity

### Background

The server endpoint `POST /api/community/contribute` uses Redis `hSetNX` on key `patchwork:campaign:{dateKey}:contributors` with field `user:{username}` or `anon:{clientToken}`. This is an atomic "set if not exists" that returns 1 on first write and 0 on subsequent calls. The repair counter is at key `patchwork:campaign:{dateKey}:repairs`.

If `hSetNX` succeeds (returns 1) but the subsequent `incrBy` throws, the server rolls back the hash entry via `hDel` so the contributor is not permanently locked out.

A self-healing reconciliation runs on every read: `totalRepairs = Math.max(counterTotal, contributorsCount)`.

### REQ-COM-1 — Duplicate contributors cannot increment the counter
A single contributor (identified by Reddit username or validated client token) must result in exactly one increment of the repairs counter per UTC day, regardless of how many times they submit.

**Acceptance criteria:**
- First contribution from `user:alice` → counter increments from N to N+1, `status = 'success'`, `contributed = true`
- Second contribution from `user:alice` same day → counter stays at N+1, `status = 'already_contributed'`, `contributed = false`, `duplicate = true`
- Contribution from `user:bob` → counter increments to N+2

### REQ-COM-2 — Concurrent submissions from the same contributor result in exactly one increment
When two requests arrive simultaneously for the same contributor, the atomic `hSetNX` guarantees only one succeeds.

**Acceptance criteria:**
- Two concurrent `contribute` calls for the same contributor result in exactly one `'success'` response and one `'already_contributed'` response
- The counter increments by exactly 1, not 2
- The contributors hash has exactly one entry for that contributor

### REQ-COM-3 — Rollback prevents permanent lockout on counter failure
If `incrBy` fails after `hSetNX` has already registered the contributor, `hDel` must remove the hash entry so a retry is allowed.

**Acceptance criteria:**
- Simulated `incrBy` failure after `hSetNX` success: the contributor entry is removed from the hash
- Counter is not incremented
- A subsequent retry attempt is treated as a first contribution, not a duplicate

### REQ-COM-4 — Idempotent retry does not double-count
If the server successfully processes a contribution but the network drops before the client receives the response, the client may retry. The retry must receive `'already_contributed'` with the same counter total.

**Acceptance criteria:**
- `handleContribute('user:diana')` called once → `{status: 'success', contributed: true, totalRepairs: N+1}`
- `handleContribute('user:diana')` called again (simulating retry) → `{status: 'already_contributed', contributed: false, duplicate: true, totalRepairs: N+1}`
- Counter value does not change between first and second call

### REQ-COM-5 — Self-healing reconciles drifted counter
If the `repairs` counter is lower than the actual number of registered contributors (due to a lost `incrBy`), the status endpoint must return and persist the higher value.

**Acceptance criteria:**
- With `contributorsCount = 5` and `counterTotal = 4`: `totalRepairs = 5`
- The `repairs` Redis key is updated to `5`
- `calculateMilestone(5, 100).percent = 5`

### REQ-COM-6 — Payload validation rejects invalid contributions
The server must reject contributions with the wrong puzzle ID, out-of-range move counts, malformed client tokens, or a date that doesn't match today's UTC date.

**Acceptance criteria:**
- `puzzleId !== getExpectedPuzzleForDate().id` → 400, `status = 'error'`
- `movesUsed <= 0` or `movesUsed > puzzle.moveLimit` → 400, `status = 'error'`
- `clientToken` length < 8 or length > 64 or contains non-alphanumeric/non-dash/non-underscore characters → 400
- `dateKey !== getUtcDateKey()` → 400, `status = 'date_mismatch'`

### REQ-COM-7 — Reddit username takes precedence over client token for contributor identity
When a Reddit username is available, it must be used as the contributor identity; the client token must be ignored.

**Acceptance criteria:**
- `resolveContributor('SnooBuilder', 'anon_malicious_token')` = `'user:SnooBuilder'`
- `resolveContributor(null, 'anon_valid_token_123')` = `'anon:anon_valid_token_123'`
- `resolveContributor(null, undefined)` = `null` (request rejected)

---

## 6. Regression Protection

### REQ-REG-1 — Existing tests continue to pass
No change introduced by this spec may cause any of the 61 existing tests in `circuitLogic.test.ts` to fail.

**Acceptance criteria:**
- `npm run test:unit` exits 0 after all implementation work
- `npm run test:types` exits 0 (no TypeScript errors introduced)
- `npm run lint` exits 0 (no ESLint errors introduced)
- `npm run build` exits 0 (no build errors introduced)

### REQ-REG-2 — Storage key compatibility is preserved
Existing localStorage keys (`patchwork_daily_completion_v1_{dateKey}`, `patchwork_stats_v2`, `patchwork_client_token_v1`) and Redis key patterns (`patchwork:campaign:{dateKey}:repairs`, `patchwork:campaign:{dateKey}:contributors`) must not be changed or renamed.

**Acceptance criteria:**
- No rename or format change to any of the above storage keys
- `migrateStats` continues to handle both v1 and v2 stored formats without data loss

### REQ-REG-3 — No new runtime dependencies introduced
Implementation must use only packages already present in `package.json`. Test-only utilities (`node:test`, `node:assert`) are exempt.

**Acceptance criteria:**
- `package.json` dependencies and devDependencies sections are unchanged after implementation

### REQ-REG-4 — Edge cases identified during analysis are covered by new tests
The following edge cases currently lack explicit tests and must have one dedicated test block each.

| ID | Edge case | Existing coverage |
|----|-----------|-------------------|
| EC-01 | `rotateMask(0)` returns 0 | None — existing tests only use Direction constants |
| EC-02 | `rotateMask` output is in range 0–15 for every input 0–15 | None — existing tests cover named combos only |
| EC-03 | `simulateCircuit([], gridSize)` returns empty safe result | None |
| EC-04 | `simulateCircuit` with power tile at `currentMask = 0`, no receivers | None — existing no-receiver test uses mask E |
| EC-05 | `simulateCircuit` with power tile present but no receiver tiles | None — EC-03 covers empty array; this covers power-only grid |
| EC-06 | `calculateStreaks` with a single entry from yesterday keeps streak alive | None — existing tests use "yesterday + prior days" combos |
| EC-07 | `calculateStreaks` with a gap breaks current streak but preserves longest | Partial — existing "breaks streak when a day is missed" covers today, not an interior gap |
| EC-08 | `getDailyPuzzleIndex` on the anchor epoch date returns 0 | None |
| EC-09 | `getDailyPuzzleIndex` on a date before the anchor epoch clamps to index 0 | None |
| EC-10 | `getUtcDateKey` output always matches `/^\d{4}-\d{2}-\d{2}$/` | Partial — existing test checks three specific dates; this adds a loop over varied dates |
| EC-11 | `validatePuzzleConfig` detects an already-solved initial state | None — existing tests only confirm valid puzzles pass |
| EC-12 | Puzzle pool cycles back to the same index after exactly `poolLength` days | None — existing tests check two consecutive days only |

**Note on EC-07**: The existing test `'calculateStreaks breaks streak when a day is missed'` covers today in the array with a gap two days ago. EC-07 covers a gap entirely within a past run, without today in the history — a distinct scenario verified in Task 5.

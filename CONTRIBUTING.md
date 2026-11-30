# Contributing to PATCHWORK

Thank you for your interest in contributing to PATCHWORK! We welcome puzzle designers, developers, and visual polishers.

---

## 🛠️ Development Setup

1. **Prerequisites**:
   - Node.js 22 or newer
   - npm 10+
   - Devvit CLI: `npm install -g devvit`

2. **Clone & Install**:
   ```bash
   git clone https://github.com/aastha-yadav2/PatchWork.git
   cd PatchWork/patchwork1720
   npm install
   ```

3. **Running Quality Checks**:
   Always ensure tests, typecheck, and lint pass before submitting changes:
   ```bash
   npm run test:unit    # Unit & solvability test suite
   npm run test:types   # TypeScript compilation check across all projects
   npx eslint src/      # ESLint validation
   npm run build        # Production bundle build
   ```

---

## 🧩 Authoring New Daily Puzzles

We welcome new curated sector puzzles! All puzzles live in `src/client/game/puzzlePool.ts`.

### Puzzle Design Rules
1. **Grid Dimensions**: Exactly 5×5 (`gridSize: 5`, indices `(0, 0)` through `(4, 4)`).
2. **Terminal Nodes**: Exactly **1 Power Source** and **3 Receivers**.
3. **Directional Bitmasks**:
   - `Direction.N = 1`
   - `Direction.E = 2`
   - `Direction.S = 4`
   - `Direction.W = 8`
4. **Solvability Requirement**:
   - The puzzle **must be mathematically solvable** within its designated `moveLimit`.
   - The initial configuration must **not** start in a pre-solved winning state.
   - You must include `solutionMoves` metadata and verify it with the automated test solver in `src/client/game/circuitLogic.test.ts`.

### Difficulty Tiers
- **EASY**: 20–28 move limit. Clear pathways, minimal dead ends.
- **NORMAL**: 18–24 move limit. Multiple parallel branches requiring coordinated routing.
- **HARD**: 14–20 move limit. Deceptive loops and strict move constraints.

---

## 📋 Pull Request Guidelines

1. **Branch Naming**: Use descriptive prefixes like `feat/sector-088`, `fix/hud-alignment`, or `docs/architecture-update`.
2. **Commit Messages**: Follow standard conventional commits (e.g. `feat: add Sector 087 to curated puzzle pool`).
3. **No External Backends**: PATCHWORK relies exclusively on Reddit Devvit-native primitives. Do not add external database drivers or cloud SDKs.
4. **Automated Verification**: Every PR must pass `npm run test:unit`, `npm run test:types`, and `npm run build`.

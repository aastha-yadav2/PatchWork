<div align="center">

# ⚡ PATCHWORK

**Restore the signal. One connection at a time.**

*A daily community circuit-repair puzzle game built natively for Reddit's Devvit Game of the Day Hackathon.*

[![Devvit Platform](https://img.shields.io/badge/Reddit-Devvit%20Web-FF4500?style=for-the-badge&logo=reddit&logoColor=white)](https://developers.reddit.com/)
[![React 19](https://img.shields.io/badge/React-19.0-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4.0-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Vite](https://img.shields.io/badge/Vite-6.2-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![License: BSD-3-Clause](https://img.shields.io/badge/License-BSD--3--Clause-blue?style=for-the-badge)](./LICENSE)

---

[Gameplay](#-gameplay--mechanics) •
[Daily Engine](#-daily-challenge-engine) •
[Community Restoration](#-community-restoration-layer) •
[Architecture](#-architecture) •
[Quick Start](#-quick-start) •
[Testing](#-testing--quality-assurance)

---

</div>

## 📖 Overview

**PATCHWORK** transforms the classic puzzle genre into a collective community restoration event. 

Deep within an abandoned grid, critical communication sectors have suffered catastrophic electrical disruptions. Every day at 00:00 UTC, a new sector comes online. Players rotate circuit conduits on a 5×5 grid to re-establish reciprocal connections from a primary power source to three sensitive receiver relays.

While each player solves their own isolated daily puzzle, every verified repair transmits telemetry back to Reddit's Devvit Redis database, advancing a shared subreddit restoration meter from **Signal Offline** to **Sector Restored**.

---

## 🎮 Gameplay & Mechanics

```
┌───┐       ┌───┐       ┌───┐       ┌───┐       ┌───┐
│ ⚡ │ ────> │ ═ │ ────> │ ╗ │ ────> │ ║ │ ────> │ 🛰️ │
└───┘       └───┘       └───┘       └───┘       └───┘
SOURCE      WIRE        CORNER       WIRE      RECEIVER
```

### The Rules
1. **The Grid**: A 5×5 array containing **1 Power Source**, **3 Receivers**, rotatable wire pathways, blocked nodes, and empty sockets.
2. **Directional Bitmask Ports**: Every circuit tile exposes up to four directional ports encoded as bitwise flags:
   - **North (`N = 1`)**
   - **East (`E = 2`)**
   - **South (`S = 4`)**
   - **West (`W = 8`)**
3. **Reciprocal Connection**: Electricity flows between adjacent tiles **if and only if** both tiles expose matching opposing ports (e.g., East port meeting West port). A single mismatched wire prevents current propagation.
4. **Energy (Move) Budget**: Each sector provides a calibrated energy limit. Every 90° clockwise rotation consumes 1 unit of energy.
5. **Victory Condition**: Energize all 3 receivers simultaneously before exhausting the energy budget.
6. **Defeat Condition**: Deplete the energy budget while any receiver remains disconnected.

---

## 📅 Daily Challenge Engine

PATCHWORK avoids arbitrary client-side random generation. All puzzle assignments are deterministic and globally synchronized.

- **UTC Boundary Synchronization**: The daily key is strictly evaluated as `YYYY-MM-DD` in UTC via `getUtcDateKey()`. Whether a player launches the game in Tokyo, London, or San Francisco, they play the identical sector.
- **Epoch-Based Rotation**: A continuous cycle counter calculates `dayIndex = Math.floor((currentUtc - epoch) / 86400000) % poolLength`.
- **Curated Sector Pool**: Puzzles are meticulously hand-crafted and validated across three difficulty tiers:
  - **EASY**: High energy limit, intuitive branch topologies.
  - **NORMAL**: Balanced branches requiring multi-path bifurcations.
  - **HARD**: Strict energy limits with deceptive parallel loops and dead-end decoys.
- **Solvability Guarantee**: Every puzzle in the pool is verified through automated breadth-first search solvers before being committed to production.

---

## 🌐 Community Restoration Layer

PATCHWORK bridges individual puzzle satisfaction with collective subreddit collaboration.

```
┌─────────────────────────────────────────────────────────────────┐
│ COMMUNITY RESTORATION: 42 / 100 REPAIRS (42%)                   │
│ [█████████████████░░░░░░░░░░░░░░░░░░░░░░░░░] SIGNAL RECONNECTED │
└─────────────────────────────────────────────────────────────────┘
```

- **Reddit-Native Redis Storage**: All aggregate campaign metrics are persisted in Reddit Devvit Redis (`@devvit/web/server`).
- **Atomic Duplicate Prevention**: To eliminate double-counting from page refreshes, rapid clicking, or multi-device sessions, submissions utilize Redis `hSetNX` on a contributor hash (`user:${username}` or anonymous device token). If the hash field exists, the contribution is rejected as a duplicate without incrementing the counter.
- **Milestone Tiers**:
  | Tier | Range | Status | Aesthetic State |
  | :---: | :---: | :--- | :--- |
  | **0** | `0% – 24%` | **Signal Offline** | Muted slate conduits, dormant beacons |
  | **1** | `25% – 49%` | **Signal Stabilizing** | Flickering teal pulse, low hum |
  | **2** | `50% – 74%` | **Signal Reconnected** | Steady cyan glow, synchronized trace lines |
  | **3** | `75% – 99%` | **Network Recovering** | High-intensity cyan conduit illumination |
  | **4** | `100%+` | **Sector Restored** | Overcharged emerald/cyan cascade, sector cleared |

---

## 🏛️ Architecture

```
┌───────────────────────────────────────────────────────────────┐
│                      PATCHWORK PLATFORM                       │
└───────────────────────────────────────────────────────────────┘
                               │
       ┌───────────────────────┴───────────────────────┐
       ▼                                               ▼
┌───────────────────────────────┐       ┌───────────────────────────────┐
│       CLIENT (Vite+React)     │       │     SERVER (Devvit+Hono)      │
├───────────────────────────────┤       ├───────────────────────────────┤
│ • Splash Screen (Post View)   │       │ • Hono API Routing            │
│ • Expanded Game Screen        │ ────> │ • Context & Username Auth     │
│ • BFS Circuit Simulator       │ (HTTP)│ • Devvit Redis Engine         │
│ • SVG Circuit Board Engine    │       │ • Campaign Boundary Validator │
│ • Local Completion Cache      │       │ • Atomic Deduplication        │
└───────────────────────────────┘       └───────────────────────────────┘
                               │
                               ▼
                ┌───────────────────────────────┐
                │        SHARED CONTRACTS       │
                ├───────────────────────────────┤
                │ • API Types & Interfaces      │
                │ • Directional Bitmask Flags   │
                │ • Milestone Formulas          │
                │ • UTC Date Key Helpers        │
                └───────────────────────────────┘
```

For full architectural diagrams, component contracts, and simulation algorithms, read [ARCHITECTURE.md](./ARCHITECTURE.md).

---

## 📁 Repository Structure

```
patchwork1720/
├── .github/                 # Workflows, CI, Dependabot
├── public/                  # Static assets & game icons
├── src/
│   ├── client/              # React frontend (Vite)
│   │   ├── game/            # Circuit board, tiles, HUD, simulation, puzzles
│   │   │   ├── CircuitBoard.tsx
│   │   │   ├── CircuitTile.tsx
│   │   │   ├── CommunityRestorationMeter.tsx
│   │   │   ├── GameHUD.tsx
│   │   │   ├── PatchworkGame.tsx
│   │   │   ├── circuitLogic.ts       # BFS circuit engine
│   │   │   ├── circuitLogic.test.ts  # Node.js unit tests
│   │   │   ├── circuitTypes.ts       # Directional masks & data types
│   │   │   ├── communityService.ts   # Client telemetry hook & API client
│   │   │   ├── completionStorage.ts  # localStorage adapter
│   │   │   ├── dailyEngine.ts        # UTC date & cycle calculation
│   │   │   ├── puzzleData.ts         # Initial active puzzle
│   │   │   ├── puzzlePool.ts         # Curated sector collection
│   │   │   └── puzzleValidation.ts   # Automated puzzle validator
│   │   ├── splash.tsx       # Reddit feed landing view
│   │   ├── game.tsx         # Expanded mode game launcher
│   │   └── index.css        # Tailwind v4 styles & neon glow tokens
│   ├── server/              # Devvit Web Server (Hono)
│   │   ├── core/post.ts     # Post creation & lifecycle
│   │   ├── routes/api.ts    # REST endpoints (/community/status, /contribute)
│   │   └── index.ts         # Server entrypoint
│   └── shared/              # Cross-boundary types & utilities
│       ├── api.ts           # Shared API contracts
│       └── community.ts     # Campaign constants & milestone math
├── tools/                   # TypeScript configs & test module hooks
├── ARCHITECTURE.md          # In-depth architectural blueprint
├── CODE_OF_CONDUCT.md       # Contributor code of conduct
├── CONTRIBUTING.md          # Contribution & puzzle authoring guide
├── LICENSE                  # BSD-3-Clause license
├── README.md                # Project documentation
├── SECURITY.md              # Security & responsible disclosure policy
└── package.json
```

---

## 🚀 Quick Start

### Prerequisites
- [Node.js](https://nodejs.org/) (version 22 or newer recommended)
- [Reddit Developer Account](https://developers.reddit.com/)
- Reddit Devvit CLI:
  ```bash
  npm install -g devvit
  ```

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/aastha-yadav2/PatchWork.git
   cd PatchWork/patchwork1720
   ```
2. Install dependencies:
   ```bash
   npm install
   ```

### Running Locally
To launch the interactive Reddit Devvit playtest session in your test subreddit:
```bash
# Log in to Reddit Devvit CLI
devvit login

# Start development playtest server
npm run dev
```

### Production Build
Compile client bundles and server assets:
```bash
npm run build
```

---

## 🧪 Testing & Quality Assurance

PATCHWORK maintains zero tolerance for unverified puzzles or broken circuit topologies.

```bash
# Run unit tests and puzzle solvability verifications
npm run test:unit

# Run full project type checking (Client, Server, Shared)
npm run test:types

# Run ESLint validation
npx eslint src/client/splash.tsx src/client/game/ src/server/ src/shared/
```

### Automated Verifications Include:
- Bitwise 90° clockwise mask rotations.
- Reciprocal port connectivity guarantees.
- Non-conductive isolation of blocked and empty tiles.
- Proof of exact solvability sequences for all curated sectors.
- Strict UTC date boundary cross-midnight stability.
- Atomic duplicate prevention logic.
- Total client board isolation across independent game sessions.

---

## 🗺️ Hackathon Roadmap

- [x] **Phase 1: Game Identity & Landing Experience**: Custom low-power cybernetic landing screen, Devvit expanded-mode bridge, responsive viewport adaptation.
- [x] **Phase 2: Core Circuit Gameplay**: 5×5 interactive grid, BFS electrical simulation, 4-directional bitmask ports, receiver energization.
- [x] **Phase 2.1: Rigorous Solvability Audit**: BFS sequence verification, move limit calibration, state immutability audit.
- [x] **Phase 3: Daily Challenge Engine**: Deterministic UTC puzzle rotation, curated EASY/NORMAL/HARD puzzle pool, local completion persistence.
- [x] **Phase 4: Community Restoration Layer**: Reddit Devvit Redis campaign storage, atomic duplicate prevention (`hSetNX`), milestone progression, live telemetry UI.
- [x] **Phase 5: Social & Sharing Layer**: Native Web Share API, spoiler-free diagnostic report card, clipboard fallback, deterministic UTC streak engine, personal operator telemetry modal, and community milestone celebration banners.

---

## 📄 Documentation Links

- [Architecture Blueprint](./ARCHITECTURE.md)
- [Contributing Guide & Puzzle Authoring](./CONTRIBUTING.md)
- [Security Policy](./SECURITY.md)
- [Code of Conduct](./CODE_OF_CONDUCT.md)
- [License](./LICENSE)

---

<div align="center">
  <sub>Built with ❤️ for the Reddit Devvit Game of the Day Hackathon.</sub>
</div>

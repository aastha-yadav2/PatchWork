# PATCHWORK

> **Restore the signal. One connection at a time.**

PATCHWORK is a daily community circuit-repair puzzle game built for Reddit's Devvit Game of the Day Hackathon.

Players receive a daily scrambled circuit grid, rotate circuit tiles to route power from a primary power source to all sector receivers, and contribute their successful repairs to a shared subreddit-wide community restoration mission.

---

## Features

- **Daily Challenge Engine**: Deterministic daily puzzle rotation synchronized to UTC calendar days. Every player worldwide receives the same puzzle on the same day.
- **Circuit Simulation**: Real-time BFS electrical simulation ensuring electricity only propagates across reciprocal matching tile ports (North, East, South, West).
- **Curated Puzzle Pool**: Hand-crafted, verified solvable sectors across EASY, NORMAL, and HARD difficulty tiers with strict move budgets.
- **Community Restoration Layer**: Reddit-native community progression powered by Devvit Redis. Player completions contribute to a collective daily restoration goal with atomic duplicate prevention (`hSetNX`).
- **Cyberpunk / Low-Power Aesthetic**: Deep midnight background, electric cyan energy conduits, warm orange indicators, and responsive Reddit interactive post UI.

---

## Tech Stack

- **Platform**: [Reddit Devvit Web](https://developers.reddit.com/)
- **Frontend**: React 19, Tailwind CSS v4, Lucide icons, Vite
- **Backend / Persistence**: Hono routing running on Devvit Web Server with Redis storage
- **Testing**: Node.js native test runner (`node:test`, `node:assert/strict`)

---

## Getting Started

### Prerequisites

- Node.js 22+
- Devvit CLI: `npm install -g devvit`

### Commands

- `npm run dev`: Starts local Devvit playtest development server
- `npm run build`: Compiles client webview and server bundle
- `npm run test:unit`: Runs full unit and puzzle solvability test suite
- `npm run test:types`: Runs TypeScript typecheck across client, server, and shared projects
- `npx eslint`: Runs ESLint validation
- `npm run deploy`: Deploys app to Reddit Devvit platform

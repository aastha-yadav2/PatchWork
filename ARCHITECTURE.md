# PATCHWORK Architecture Blueprint

> Technical Specification and System Design for the PATCHWORK Circuit-Repair Game on Reddit Devvit Web.

---

## 1. High-Level System Architecture

PATCHWORK is structured as a decoupled client-server application hosted entirely inside the **Reddit Devvit Web** ecosystem. The application runs as an interactive Reddit post, transitioning seamlessly from an inline feed view (`splash.tsx`) to an immersive expanded canvas (`game.tsx`).

```mermaid
graph TD
    subgraph Reddit Post Feed
        S[splash.tsx - Splash / Landing] -->|requestExpandedMode| E[game.tsx - Expanded Window]
    end

    subgraph Client Application [React 19 + Vite]
        E --> PG[PatchworkGame.tsx]
        PG --> HUD[GameHUD.tsx]
        PG --> CB[CircuitBoard.tsx]
        CB --> CT[CircuitTile.tsx x25]
        PG --> CS[circuitLogic.ts - BFS Simulation]
        PG --> DE[dailyEngine.ts - UTC Cycle Math]
        PG --> CRM[CommunityRestorationMeter.tsx]
        PG --> CServ[communityService.ts]
    end

    subgraph Server Runtime [Devvit Web Server + Hono]
        CServ -->|fetch /api/community/*| Hono[Hono Router - api.ts]
        Hono --> Auth[Reddit Context & Username Resolver]
        Hono --> Redis[Devvit Native Redis Store]
    end

    subgraph Persistence Schema [Redis]
        Redis --> R1[Key: patchwork:campaign:YYYY-MM-DD:repairs]
        Redis --> R2[Key: patchwork:campaign:YYYY-MM-DD:contributors]
    end
```

---

## 2. Electrical Simulation Engine

The core simulation model operates entirely deterministically on the client to provide zero-latency interaction feedback.

### 2.1 Directional Bitmask Encoding
Every tile port is represented as a single bit in a 4-bit unsigned integer:

```
        North (1 << 0) = 1
              ▲
              │
West (1 << 3) │   East (1 << 1) = 2
  8 ◄─────────┼─────────►
              │
              ▼
        South (1 << 2) = 4
```

| Direction | Bit Shift | Integer Value | Hex | Binary |
| :--- | :---: | :---: | :---: | :---: |
| **North (N)** | `1 << 0` | 1 | `0x1` | `0001` |
| **East (E)** | `1 << 1` | 2 | `0x2` | `0010` |
| **South (S)** | `1 << 2` | 4 | `0x4` | `0100` |
| **West (W)** | `1 << 3` | 8 | `0x8` | `1000` |

### 2.2 Constant-Time Rotation
When a player clicks a rotatable tile, its active ports are rotated 90° clockwise using bitwise operators:
$$\text{rotatedMask} = ((\text{mask} \ \& \ 7) \ll 1) \ \mid \ ((\text{mask} \ \& \ 8) \gg 3)$$

This guarantees $O(1)$ port updates without array allocations or trigonometry.

### 2.3 Reciprocal Port Matching
Electricity does not flow merely because two tiles are adjacent. Conduction requires **reciprocal port alignment**:
- Tile $A$ at $(r, c)$ must have port $D$.
- Adjacent Tile $B$ at $(r', c')$ must have opposing port $\text{OPPOSING}(D)$.

$$\text{OPPOSING}(N) = S, \quad \text{OPPOSING}(E) = W, \quad \text{OPPOSING}(S) = N, \quad \text{OPPOSING}(W) = E$$

### 2.4 Breadth-First Search (BFS) Conduction Algorithm
Electricity propagation is evaluated from scratch upon each rotation:

```mermaid
flowchart TD
    Start([Tile Clicked]) --> Rotate[Rotate Tile 90° & Update Mask]
    Rotate --> InitBFS[Find Power Source Node & Enqueue]
    InitBFS --> Dequeue{Queue Empty?}
    Dequeue -- Yes --> EvaluateWin[Check Receiver Energization]
    Dequeue -- No --> Pop[Pop Current Node]
    Pop --> Neighbors[Iterate 4 Orthogonal Neighbors]
    Neighbors --> ReciprocalCheck{Valid Adjacent Tile & Reciprocal Ports?}
    ReciprocalCheck -- No --> Neighbors
    ReciprocalCheck -- Yes --> UnvisitedCheck{Unvisited & Unblocked?}
    UnvisitedCheck -- Yes --> MarkPowered[Mark Neighbor Powered & Save Active Port]
    MarkPowered --> Enqueue[Enqueue Neighbor]
    Enqueue --> Neighbors
    UnvisitedCheck -- No --> Neighbors
    EvaluateWin --> CheckVictory{All Receivers Powered?}
    CheckVictory -- Yes --> VictoryState[Set status = 'won' & Trigger Community Submission]
    CheckVictory -- No --> CheckMoves{Moves Used >= Limit?}
    CheckMoves -- Yes --> DefeatState[Set status = 'lost']
    CheckMoves -- No --> PlayState[Remain in status = 'playing']
```

---

## 3. Daily Challenge Engine

### 3.1 UTC Calendar Synchronization
To ensure all players worldwide face the identical puzzle regardless of timezone, the date boundary is locked to UTC midnight.

```typescript
export function getUtcDateKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
```

### 3.2 Modulo Indexing
The active puzzle is selected deterministically from the curated puzzle pool using an epoch offset:
$$\text{Day Number} = \left\lfloor \frac{\text{Timestamp}_{\text{UTC}} - \text{Epoch}_{\text{UTC}}}{86{,}400{,}000} \right\rfloor$$
$$\text{Pool Index} = \text{Day Number} \pmod{\text{Pool Length}}$$

---

## 4. Community Restoration Subsystem

### 4.1 Persistence Schema (Devvit Redis)
Community restoration leverages Reddit's isolated per-post Redis store.

| Key Template | Redis Type | Structure / Value | Concurrency Control |
| :--- | :--- | :--- | :--- |
| `patchwork:campaign:${dateKey}:repairs` | String | Integer counter (`0...N`) | `redis.incrBy(key, 1)` |
| `patchwork:campaign:${dateKey}:contributors` | Hash | `field: contributorId` → `value: timestamp` | `redis.hSetNX(key, id, time)` |

### 4.2 Atomic Deduplication Sequence
To prevent artificial inflation from repeated reloads or rapid clicks:

```mermaid
sequenceDiagram
    autonumber
    actor Player
    participant Client as PatchworkGame (Client)
    participant Hono as Devvit Web Server (Hono)
    participant Redis as Devvit Redis

    Player->>Client: Solves final circuit connection
    Client->>Client: BFS confirms isAllPowered == true
    Client->>Hono: POST /api/community/contribute { dateKey, puzzleId, movesUsed }
    Hono->>Hono: Resolve user identity (reddit.getCurrentUsername() or clientToken)
    Hono->>Redis: hSetNX(contributorsKey, contributorId, timestamp)
    alt First completion of the day (hSetNX returns 1)
        Redis-->>Hono: 1 (Key created)
        Hono->>Redis: incrBy(repairsKey, 1)
        Redis-->>Hono: newTotal
        Hono-->>Client: { status: 'success', contributed: true, totalRepairs: newTotal }
        Client->>Player: Display "+1 REPAIR LOGGED" Banner
    else Already completed today (hSetNX returns 0)
        Redis-->>Hono: 0 (Field already exists)
        Hono-->>Client: { status: 'already_contributed', contributed: false, duplicate: true }
        Client->>Player: Display "REPAIR ALREADY RECORDED" Banner
    end
```

---

## 5. Security & Isolation Model

1. **Board Isolation**: Each player's board exists only in client memory. No player can alter or sabotage another player's circuit layout.
2. **Read-Only Inspection**: Client requests cannot directly modify arbitrary Redis keys. All mutations go through strictly validated backend routes.
3. **No External Network Dependencies**: The application runs completely enclosed within Reddit's sandboxed Devvit Web runtime without external cloud APIs.

import {
  Direction,
  DIRECTION_DELTAS,
  OPPOSITE_DIRECTION,
} from './circuitTypes';
import type { SimulationResult, TileData } from './circuitTypes';

/**
 * Rotates a 4-bit connection mask clockwise by 90 degrees.
 * N (1) -> E (2)
 * E (2) -> S (4)
 * S (4) -> W (8)
 * W (8) -> N (1)
 */
export function rotateMask(mask: number): number {
  return ((mask & 7) << 1) | ((mask & 8) >> 3);
}

/**
 * Rotates a 4-bit connection mask clockwise by a multiple of 90 degrees.
 */
export function rotateMaskSteps(mask: number, steps: number): number {
  const normSteps = ((steps % 4) + 4) % 4;
  let result = mask;
  for (let i = 0; i < normSteps; i++) {
    result = rotateMask(result);
  }
  return result;
}

/**
 * Calculates currentMask given baseMask and rotation angle (degrees: 0, 90, 180, 270).
 */
export function calculateRotatedMask(baseMask: number, rotation: number): number {
  const steps = Math.floor(rotation / 90) % 4;
  return rotateMaskSteps(baseMask, steps);
}

/**
 * Runs BFS electricity simulation from the power source across the circuit grid.
 * Only connections with matching reciprocal ports transmit electrical current.
 */
export function simulateCircuit(tiles: TileData[], gridSize: number = 5): SimulationResult {
  const grid: (TileData | null)[][] = Array.from({ length: gridSize }, () =>
    Array.from({ length: gridSize }, () => null)
  );

  let powerTile: TileData | null = null;
  let totalReceivers = 0;

  for (const tile of tiles) {
    if (tile.row >= 0 && tile.row < gridSize && tile.col >= 0 && tile.col < gridSize) {
      const rowArr = grid[tile.row];
      if (rowArr) {
        rowArr[tile.col] = tile;
      }
    }
    if (tile.type === 'power') {
      powerTile = tile;
    } else if (tile.type === 'receiver') {
      totalReceivers++;
    }
  }

  const poweredTileIds = new Set<string>();
  const activePorts = new Map<string, number>();

  if (!powerTile) {
    return {
      poweredTileIds,
      activePorts,
      poweredReceivers: 0,
      totalReceivers,
      isAllPowered: false,
      powerSourceId: null,
    };
  }

  // Power source is always powered
  poweredTileIds.add(powerTile.id);
  activePorts.set(powerTile.id, 0);

  const queue: TileData[] = [powerTile];
  let poweredReceivers = 0;

  const directions = [Direction.N, Direction.E, Direction.S, Direction.W];

  while (queue.length > 0) {
    const current = queue.shift()!;

    for (const dir of directions) {
      // Check if current tile has outgoing port in this direction
      if ((current.currentMask & dir) !== 0) {
        const delta = DIRECTION_DELTAS[dir];
        if (!delta) continue;

        const nr = current.row + delta.r;
        const nc = current.col + delta.c;

        if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize) {
          const neighbor = grid[nr]?.[nc];

          if (neighbor && neighbor.type !== 'empty' && neighbor.type !== 'blocked') {
            const oppDir = OPPOSITE_DIRECTION[dir];
            if (oppDir === undefined) continue;

            // Verify matching reciprocal port on neighbor
            if ((neighbor.currentMask & oppDir) !== 0) {
              // Mark ports as actively conducting
              const currentActive = activePorts.get(current.id) ?? 0;
              activePorts.set(current.id, currentActive | dir);

              const neighborActive = activePorts.get(neighbor.id) ?? 0;
              activePorts.set(neighbor.id, neighborActive | oppDir);

              // Traverse into neighbor if unvisited
              if (!poweredTileIds.has(neighbor.id)) {
                poweredTileIds.add(neighbor.id);

                if (neighbor.type === 'receiver') {
                  poweredReceivers++;
                }

                queue.push(neighbor);
              }
            }
          }
        }
      }
    }
  }

  const isAllPowered = totalReceivers > 0 && poweredReceivers === totalReceivers;

  return {
    poweredTileIds,
    activePorts,
    poweredReceivers,
    totalReceivers,
    isAllPowered,
    powerSourceId: powerTile.id,
  };
}

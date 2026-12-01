import { CircuitTile } from './CircuitTile';
import type { TileData } from './circuitTypes';

interface CircuitBoardProps {
  tiles: TileData[];
  poweredTileIds: Set<string>;
  activePorts: Map<string, number>;
  onRotateTile: (tileId: string) => void;
  disabled?: boolean;
}

export const CircuitBoard = ({
  tiles,
  poweredTileIds,
  activePorts,
  onRotateTile,
  disabled = false,
}: CircuitBoardProps) => {
  return (
    <div className="circuit-board-chassis relative mx-auto aspect-square w-full max-w-[420px] rounded-2xl p-2 backdrop-blur-md sm:p-3">
      {/* Corner Tech Brackets */}
      <div className="pointer-events-none absolute -top-1 -left-1 h-4 w-4 rounded-tl border-t-2 border-l-2 border-[#00e5ff] shadow-[0_0_8px_rgba(0,229,255,0.45)]" />
      <div className="pointer-events-none absolute -top-1 -right-1 h-4 w-4 rounded-tr border-t-2 border-r-2 border-[#00e5ff] shadow-[0_0_8px_rgba(0,229,255,0.45)]" />
      <div className="pointer-events-none absolute -bottom-1 -left-1 h-4 w-4 rounded-bl border-b-2 border-l-2 border-[#00e5ff] shadow-[0_0_8px_rgba(0,229,255,0.45)]" />
      <div className="pointer-events-none absolute -bottom-1 -right-1 h-4 w-4 rounded-br border-b-2 border-r-2 border-[#00e5ff] shadow-[0_0_8px_rgba(0,229,255,0.45)]" />

      {/* 5x5 Grid Container */}
      <div className="grid h-full w-full grid-cols-5 gap-1.5 sm:gap-2">
        {tiles.map((tile) => (
          <CircuitTile
            key={tile.id}
            tile={tile}
            isPowered={poweredTileIds.has(tile.id)}
            activePortMask={activePorts.get(tile.id) ?? 0}
            onRotate={onRotateTile}
            disabled={disabled}
          />
        ))}
      </div>
    </div>
  );
};

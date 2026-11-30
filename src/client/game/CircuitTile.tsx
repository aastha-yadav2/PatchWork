import { type KeyboardEvent, useId } from 'react';
import { Direction } from './circuitTypes';
import type { TileData } from './circuitTypes';

const { N, E, S, W } = Direction;

interface CircuitTileProps {
  tile: TileData;
  isPowered: boolean;
  activePortMask: number;
  onRotate?: (tileId: string) => void;
  disabled?: boolean;
}

export const CircuitTile = ({
  tile,
  isPowered,
  activePortMask,
  onRotate,
  disabled = false,
}: CircuitTileProps) => {
  const mask = tile.currentMask;
  const hasN = (mask & N) !== 0;
  const hasE = (mask & E) !== 0;
  const hasS = (mask & S) !== 0;
  const hasW = (mask & W) !== 0;

  const isNActive = (activePortMask & N) !== 0;
  const isEActive = (activePortMask & E) !== 0;
  const isSActive = (activePortMask & S) !== 0;
  const isWActive = (activePortMask & W) !== 0;

  const handleClick = () => {
    if (tile.isRotatable && !disabled && onRotate) {
      onRotate(tile.id);
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if ((e.key === 'Enter' || e.key === ' ') && tile.isRotatable && !disabled && onRotate) {
      e.preventDefault();
      onRotate(tile.id);
    }
  };

  const rawId = useId();
  const glowFilterId = `glow-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <div
      role={tile.isRotatable ? 'button' : undefined}
      tabIndex={tile.isRotatable && !disabled ? 0 : -1}
      aria-label={
        tile.isRotatable
          ? `Circuit tile at row ${tile.row + 1}, col ${tile.col + 1}. Press to rotate.`
          : `${tile.type} tile at row ${tile.row + 1}, col ${tile.col + 1}.`
      }
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={`relative aspect-square w-full select-none rounded-lg p-0.5 transition-all duration-150 ${
        tile.isRotatable && !disabled
          ? 'cursor-pointer hover:border-cyan-400/60 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400'
          : 'cursor-default'
      } ${
        isPowered && tile.type !== 'empty' && tile.type !== 'blocked'
          ? 'border border-cyan-500/50 bg-slate-900/90 shadow-[0_0_12px_rgba(0,240,255,0.2)]'
          : 'border border-slate-800/80 bg-slate-950/80'
      }`}
    >
      {/* SVG Canvas for precision circuit rendering */}
      <svg
        className="h-full w-full"
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <filter id={glowFilterId} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Tile Background Grid Texture */}
        <rect x="2" y="2" width="96" height="96" rx="6" fill="#090e17" stroke="#162235" strokeWidth="1" />
        <circle cx="10" cy="10" r="1.5" fill="#1e293b" />
        <circle cx="90" cy="10" r="1.5" fill="#1e293b" />
        <circle cx="10" cy="90" r="1.5" fill="#1e293b" />
        <circle cx="90" cy="90" r="1.5" fill="#1e293b" />

        {/* WIRE TILE PATHWAYS */}
        {tile.type === 'wire' && (
          <>
            {/* North Pathway */}
            {hasN && (
              <>
                <line
                  x1="50"
                  y1="50"
                  x2="50"
                  y2="0"
                  stroke={isNActive ? '#00f0ff' : '#334155'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  filter={isNActive ? `url(#${glowFilterId})` : undefined}
                />
                {isNActive && (
                  <line x1="50" y1="50" x2="50" y2="0" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
                )}
                <rect x="44" y="0" width="12" height="4" rx="1" fill={isNActive ? '#00f0ff' : '#475569'} />
              </>
            )}

            {/* East Pathway */}
            {hasE && (
              <>
                <line
                  x1="50"
                  y1="50"
                  x2="100"
                  y2="50"
                  stroke={isEActive ? '#00f0ff' : '#334155'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  filter={isEActive ? `url(#${glowFilterId})` : undefined}
                />
                {isEActive && (
                  <line x1="50" y1="50" x2="100" y2="50" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
                )}
                <rect x="96" y="44" width="4" height="12" rx="1" fill={isEActive ? '#00f0ff' : '#475569'} />
              </>
            )}

            {/* South Pathway */}
            {hasS && (
              <>
                <line
                  x1="50"
                  y1="50"
                  x2="50"
                  y2="100"
                  stroke={isSActive ? '#00f0ff' : '#334155'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  filter={isSActive ? `url(#${glowFilterId})` : undefined}
                />
                {isSActive && (
                  <line x1="50" y1="50" x2="50" y2="100" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
                )}
                <rect x="44" y="96" width="12" height="4" rx="1" fill={isSActive ? '#00f0ff' : '#475569'} />
              </>
            )}

            {/* West Pathway */}
            {hasW && (
              <>
                <line
                  x1="50"
                  y1="50"
                  x2="0"
                  y2="50"
                  stroke={isWActive ? '#00f0ff' : '#334155'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  filter={isWActive ? `url(#${glowFilterId})` : undefined}
                />
                {isWActive && (
                  <line x1="50" y1="50" x2="0" y2="50" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
                )}
                <rect x="0" y="44" width="4" height="12" rx="1" fill={isWActive ? '#00f0ff' : '#475569'} />
              </>
            )}

            {/* Center Junction Node */}
            <circle
              cx="50"
              cy="50"
              r="7"
              fill={isPowered ? '#00f0ff' : '#334155'}
              stroke="#090e17"
              strokeWidth="2"
              filter={isPowered ? `url(#${glowFilterId})` : undefined}
            />
            {isPowered && <circle cx="50" cy="50" r="3" fill="#ffffff" />}
          </>
        )}

        {/* POWER SOURCE TILE */}
        {tile.type === 'power' && (
          <>
            {/* Outgoing East wire: accurately glows only when actively transmitting */}
            <line
              x1="50"
              y1="50"
              x2="100"
              y2="50"
              stroke={isEActive ? '#00f0ff' : '#334155'}
              strokeWidth="8"
              strokeLinecap="round"
              filter={isEActive ? `url(#${glowFilterId})` : undefined}
            />
            {isEActive && (
              <line x1="50" y1="50" x2="100" y2="50" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
            )}
            <rect x="96" y="44" width="4" height="12" rx="1" fill={isEActive ? '#00f0ff' : '#475569'} />

            {/* Power Core Reactor */}
            <circle cx="50" cy="50" r="26" fill="#130e06" stroke="#ff7300" strokeWidth="2" strokeDasharray="4 2" />
            <circle cx="50" cy="50" r="18" fill="#0e1726" stroke="#00f0ff" strokeWidth="2.5" />
            <circle cx="50" cy="50" r="9" fill="#00f0ff" filter={`url(#${glowFilterId})`} />
            <circle cx="50" cy="50" r="4" fill="#ffffff" />
            <text x="50" y="86" textAnchor="middle" fill="#ff9933" fontSize="9" fontFamily="monospace" fontWeight="bold">
              {tile.label ?? 'PWR'}
            </text>
          </>
        )}

        {/* RECEIVER TILE */}
        {tile.type === 'receiver' && (
          <>
            {/* Incoming connection wire from its direction */}
            {hasN && (
              <>
                <line
                  x1="50"
                  y1="0"
                  x2="50"
                  y2="50"
                  stroke={isNActive ? '#00f0ff' : '#334155'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  filter={isNActive ? `url(#${glowFilterId})` : undefined}
                />
                {isNActive && (
                  <line x1="50" y1="0" x2="50" y2="50" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
                )}
              </>
            )}
            {hasE && (
              <>
                <line
                  x1="100"
                  y1="50"
                  x2="50"
                  y2="50"
                  stroke={isEActive ? '#00f0ff' : '#334155'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  filter={isEActive ? `url(#${glowFilterId})` : undefined}
                />
                {isEActive && (
                  <line x1="100" y1="50" x2="50" y2="50" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
                )}
              </>
            )}
            {hasS && (
              <>
                <line
                  x1="50"
                  y1="100"
                  x2="50"
                  y2="50"
                  stroke={isSActive ? '#00f0ff' : '#334155'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  filter={isSActive ? `url(#${glowFilterId})` : undefined}
                />
                {isSActive && (
                  <line x1="50" y1="100" x2="50" y2="50" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
                )}
              </>
            )}
            {hasW && (
              <>
                <line
                  x1="0"
                  y1="50"
                  x2="50"
                  y2="50"
                  stroke={isWActive ? '#00f0ff' : '#334155'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  filter={isWActive ? `url(#${glowFilterId})` : undefined}
                />
                {isWActive && (
                  <line x1="0" y1="50" x2="50" y2="50" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
                )}
              </>
            )}

            {/* Receiver Terminal Station */}
            <rect
              x="25"
              y="25"
              width="50"
              height="50"
              rx="8"
              fill={isPowered ? '#061726' : '#0e1420'}
              stroke={isPowered ? '#00f0ff' : '#475569'}
              strokeWidth="2.5"
            />
            {/* LED Status Light */}
            <circle
              cx="50"
              cy="45"
              r="12"
              fill={isPowered ? '#00f0ff' : '#1e293b'}
              stroke={isPowered ? '#ffffff' : '#334155'}
              strokeWidth="1.5"
              filter={isPowered ? `url(#${glowFilterId})` : undefined}
            />
            {isPowered ? (
              <path d="M 45 45 L 49 49 L 56 42" stroke="#04121f" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <circle cx="50" cy="45" r="4" fill="#f59e0b" />
            )}

            <text
              x="50"
              y="68"
              textAnchor="middle"
              fill={isPowered ? '#00f0ff' : '#94a3b8'}
              fontSize="9"
              fontFamily="monospace"
              fontWeight="bold"
            >
              {tile.label ?? 'RX'}
            </text>
          </>
        )}

        {/* BLOCKED TILE */}
        {tile.type === 'blocked' && (
          <>
            <rect x="20" y="20" width="60" height="60" rx="4" fill="#0d131f" stroke="#243247" strokeWidth="1.5" />
            {/* Heatsink / cooling fin pattern */}
            <line x1="30" y1="28" x2="70" y2="28" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
            <line x1="30" y1="36" x2="70" y2="36" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
            <line x1="30" y1="44" x2="70" y2="44" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
            <line x1="30" y1="52" x2="70" y2="52" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
            <line x1="30" y1="60" x2="70" y2="60" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
            <line x1="30" y1="68" x2="70" y2="68" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
      </svg>

      {/* Rotation indicator affordance for rotatable tiles */}
      {tile.isRotatable && !disabled && (
        <div
          className="pointer-events-none absolute bottom-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/80 text-[10px] text-cyan-400 opacity-60 transition-opacity group-hover:opacity-100"
          title="Click to rotate 90°"
        >
          <svg className="h-2.5 w-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
            <path d="M21 12a9 9 0 11-3-6.7L21 8" />
            <path d="M21 3v5h-5" />
          </svg>
        </div>
      )}
    </div>
  );
};

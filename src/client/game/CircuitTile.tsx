import { type KeyboardEvent, useId } from 'react';
import { Direction } from './circuitTypes';
import type { TileData } from './circuitTypes';

const { N, E, S, W } = Direction;

const WIRE_ARMS = [
  { dir: N, x2: 50, y2: 0, capX: 43, capY: 0, capW: 14, capH: 4 },
  { dir: E, x2: 100, y2: 50, capX: 96, capY: 43, capW: 4, capH: 14 },
  { dir: S, x2: 50, y2: 100, capX: 43, capY: 96, capW: 14, capH: 4 },
  { dir: W, x2: 0, y2: 50, capX: 0, capY: 43, capW: 4, capH: 14 },
] as const;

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
  const isActiveModule = tile.type !== 'empty' && tile.type !== 'blocked';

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
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const glowFilterId = `glow-${safeId}`;
  const plateGradId = `plate-${safeId}`;

  const surfaceClass = !isActiveModule
    ? 'circuit-tile-recessed'
    : isPowered
      ? 'circuit-tile-powered'
      : 'circuit-tile-module';

  const interactiveClass =
    tile.isRotatable && !disabled
      ? 'circuit-tile-interactive cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00e5ff] focus-visible:ring-offset-1 focus-visible:ring-offset-[#080f19]'
      : 'cursor-default';

  const renderArm = (arm: (typeof WIRE_ARMS)[number]) => {
    if ((mask & arm.dir) === 0) return null;
    const isArmActive = (activePortMask & arm.dir) !== 0;

    return (
      <g key={arm.dir}>
        {/* Dark outer conduit casing */}
        <line
          x1="50"
          y1="50"
          x2={arm.x2}
          y2={arm.y2}
          stroke="#132233"
          strokeWidth="11"
          strokeLinecap="round"
        />
        {/* Primary conductor trace */}
        <line
          x1="50"
          y1="50"
          x2={arm.x2}
          y2={arm.y2}
          stroke={isArmActive ? '#00e5ff' : '#2f4c66'}
          strokeWidth={isArmActive ? 7 : 6.5}
          strokeLinecap="round"
          filter={isArmActive ? `url(#${glowFilterId})` : undefined}
        />
        {/* Controlled neon inner filament when energized */}
        {isArmActive && (
          <line
            x1="50"
            y1="50"
            x2={arm.x2}
            y2={arm.y2}
            stroke="#cffafe"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.9"
          />
        )}
        {/* Edge terminal contact pad */}
        <rect
          x={arm.capX}
          y={arm.capY}
          width={arm.capW}
          height={arm.capH}
          rx="1"
          fill={isArmActive ? '#00e5ff' : '#3d6180'}
        />
      </g>
    );
  };

  return (
    <div
      role={tile.isRotatable ? 'button' : undefined}
      tabIndex={tile.isRotatable && !disabled ? 0 : -1}
      aria-label={
        tile.isRotatable
          ? `Circuit tile at row ${tile.row + 1}, column ${tile.col + 1}, ${isPowered ? 'powered' : 'unpowered'}. Press enter or space to rotate 90 degrees.`
          : `${tile.type} tile at row ${tile.row + 1}, column ${tile.col + 1}, ${isPowered ? 'powered' : 'unpowered'}.`
      }
      aria-disabled={tile.isRotatable && disabled ? true : undefined}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={`group relative aspect-square w-full select-none rounded-lg p-0.5 transition-all duration-150 ${interactiveClass} ${surfaceClass}`}
    >
      {/* SVG Canvas for precision dark-neon hardware rendering */}
      <svg
        className="h-full w-full"
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <filter id={glowFilterId} filterUnits="userSpaceOnUse" x="-15" y="-15" width="130" height="130">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
          <linearGradient id={plateGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop
              offset="0%"
              stopColor={!isActiveModule ? '#09101a' : isPowered ? '#101c2b' : '#0b1421'}
            />
            <stop
              offset="100%"
              stopColor={!isActiveModule ? '#060b12' : isPowered ? '#0b1421' : '#080f19'}
            />
          </linearGradient>
        </defs>

        {/* Tile Hardware Module Chassis */}
        <rect
          x="2"
          y="2"
          width="96"
          height="96"
          rx="6"
          fill={`url(#${plateGradId})`}
          stroke={!isActiveModule ? '#182738' : isPowered ? 'rgba(0, 229, 255, 0.35)' : '#1d3044'}
          strokeWidth="1"
        />
        {/* Subtle top inner bezel edge */}
        <line
          x1="8"
          y1="3.5"
          x2="92"
          y2="3.5"
          stroke={!isActiveModule ? 'rgba(38, 59, 80, 0.25)' : isPowered ? 'rgba(0, 229, 255, 0.26)' : 'rgba(148, 163, 184, 0.1)'}
          strokeWidth="1"
          strokeLinecap="round"
        />
        {/* Corner hardware rivets */}
        <circle cx="9.5" cy="9.5" r="1.4" fill={isPowered && isActiveModule ? '#1b4965' : '#1b2c3e'} />
        <circle cx="90.5" cy="9.5" r="1.4" fill={isPowered && isActiveModule ? '#1b4965' : '#1b2c3e'} />
        <circle cx="9.5" cy="90.5" r="1.4" fill={isPowered && isActiveModule ? '#1b4965' : '#1b2c3e'} />
        <circle cx="90.5" cy="90.5" r="1.4" fill={isPowered && isActiveModule ? '#1b4965' : '#1b2c3e'} />

        {/* WIRE TILE PATHWAYS */}
        {tile.type === 'wire' && (
          <>
            {WIRE_ARMS.map(renderArm)}

            {/* Center Junction Node */}
            <circle
              cx="50"
              cy="50"
              r="8.5"
              fill="#080f19"
              stroke={isPowered ? '#00e5ff' : '#263b50'}
              strokeWidth="1.5"
            />
            <circle
              cx="50"
              cy="50"
              r="5.5"
              fill={isPowered ? '#00e5ff' : '#2f4c66'}
              filter={isPowered ? `url(#${glowFilterId})` : undefined}
            />
            {isPowered && <circle cx="50" cy="50" r="2.2" fill="#cffafe" />}
          </>
        )}

        {/* POWER SOURCE TILE */}
        {tile.type === 'power' && (
          <>
            {WIRE_ARMS.map(renderArm)}

            {/* Subtle pulsing cyan halo */}
            <circle
              cx="50"
              cy="50"
              r="30"
              fill="none"
              stroke="#00e5ff"
              strokeWidth="1.4"
              opacity="0.45"
              className="animate-source-halo"
            />

            {/* Power Core Reactor */}
            <circle
              cx="50"
              cy="50"
              r="24"
              fill="#0c1522"
              stroke="#ff7300"
              strokeWidth="1.75"
              strokeDasharray="4 2.5"
            />
            <circle cx="50" cy="50" r="16.5" fill="#091828" stroke="#00e5ff" strokeWidth="2" />
            <circle cx="50" cy="50" r="8.5" fill="#00e5ff" filter={`url(#${glowFilterId})`} />
            <circle cx="50" cy="50" r="3.5" fill="#ecfeff" />
            <rect x="26" y="77" width="48" height="13" rx="3" fill="#080f19" stroke="#263b50" strokeWidth="1" />
            <text x="50" y="86.5" textAnchor="middle" fill="#fb923c" fontSize="8.5" fontFamily="monospace" fontWeight="bold">
              {tile.label ?? 'PWR'}
            </text>
          </>
        )}

        {/* RECEIVER TILE */}
        {tile.type === 'receiver' && (
          <>
            {WIRE_ARMS.map(renderArm)}

            {/* Receiver Terminal Station */}
            <rect
              x="24"
              y="24"
              width="52"
              height="52"
              rx="8"
              fill={isPowered ? '#0b1d2e' : '#0b1421'}
              stroke={isPowered ? '#00e5ff' : '#334e68'}
              strokeWidth="2"
            />
            {/* LED Status Light */}
            <circle
              cx="50"
              cy="44"
              r="11.5"
              fill={isPowered ? '#00e5ff' : '#101c2b'}
              stroke={isPowered ? '#cffafe' : '#f59e0b'}
              strokeWidth="1.5"
              filter={isPowered ? `url(#${glowFilterId})` : undefined}
            />
            {isPowered ? (
              <path
                d="M 45 44 L 49 48 L 56 41"
                stroke="#061523"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <circle cx="50" cy="44" r="4" fill="#f59e0b" />
            )}

            <text
              x="50"
              y="68"
              textAnchor="middle"
              fill={isPowered ? '#67e8f9' : '#94a3b8'}
              fontSize="8.5"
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
            <rect x="18" y="18" width="64" height="64" rx="5" fill="#080e18" stroke="#1b2c3e" strokeWidth="1.25" />
            {/* Heatsink / cooling fin pattern */}
            <line x1="28" y1="28" x2="72" y2="28" stroke="#142233" strokeWidth="2" strokeLinecap="round" />
            <line x1="28" y1="36.5" x2="72" y2="36.5" stroke="#142233" strokeWidth="2" strokeLinecap="round" />
            <line x1="28" y1="45" x2="72" y2="45" stroke="#142233" strokeWidth="2" strokeLinecap="round" />
            <line x1="28" y1="53.5" x2="72" y2="53.5" stroke="#142233" strokeWidth="2" strokeLinecap="round" />
            <line x1="28" y1="62" x2="72" y2="62" stroke="#142233" strokeWidth="2" strokeLinecap="round" />
            <line x1="28" y1="70.5" x2="72" y2="70.5" stroke="#142233" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
      </svg>

      {/* Rotation indicator affordance for rotatable tiles */}
      {tile.isRotatable && !disabled && (
        <div
          className="pointer-events-none absolute bottom-1 right-1 flex h-4 w-4 items-center justify-center rounded-full border border-[#263b50] bg-[#080f19]/90 text-[10px] text-[#00e5ff] opacity-65 transition-all group-hover:border-[#00e5ff]/60 group-hover:opacity-100"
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

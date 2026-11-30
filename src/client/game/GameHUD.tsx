import type { Difficulty } from './circuitTypes';

interface GameHUDProps {
  sector: string;
  difficulty: Difficulty;
  dateKey?: string | undefined;
  cycleNumber?: number | undefined;
  isCompletedToday?: boolean | undefined;
  poweredReceivers: number;
  totalReceivers: number;
  movesUsed: number;
  moveLimit: number;
  onReset: () => void;
  username?: string | null | undefined;
  communityRepairs?: number | undefined;
  communityGoal?: number | undefined;
  currentStreak?: number | undefined;
}

export const GameHUD = ({
  sector,
  difficulty,
  cycleNumber,
  isCompletedToday,
  poweredReceivers,
  totalReceivers,
  movesUsed,
  moveLimit,
  onReset,
  username,
  communityRepairs,
  communityGoal,
  currentStreak,
}: GameHUDProps) => {
  const movesRemaining = Math.max(0, moveLimit - movesUsed);
  const isLowMoves = movesRemaining <= 5;

  const difficultyStyle =
    difficulty === 'EASY'
      ? 'text-emerald-300 bg-emerald-950/70 border-emerald-500/40'
      : difficulty === 'HARD'
        ? 'text-orange-400 bg-orange-950/70 border-orange-500/40'
        : 'text-cyan-300 bg-cyan-950/70 border-cyan-500/40';

  return (
    <div className="w-full max-w-[440px] flex flex-col gap-2">
      {/* Top Header Bar */}
      <div className="flex items-center justify-between border-b border-cyan-900/40 pb-2">
        <div className="flex items-center gap-2">
          {/* Logo mark */}
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-cyan-500/40 bg-cyan-950/70 text-cyan-400 glow-cyan-sm">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <rect x="7" y="7" width="10" height="10" rx="2" />
              <path d="M7 12H2M22 12h-5M12 7V2M12 22v-5" />
            </svg>
          </div>
          <div className="flex flex-col">
            <span className="font-mono text-sm font-black tracking-widest text-white leading-none">PATCHWORK</span>
            <span className="font-mono text-[9px] text-cyan-400/80 mt-0.5">
              {sector} {cycleNumber ? `· CYCLE #${cycleNumber}` : ''}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Streak Badge */}
          {currentStreak !== undefined && currentStreak > 0 && (
            <span
              className="font-mono text-[9px] font-bold px-1.5 py-0.5 rounded border border-orange-500/40 bg-orange-950/70 text-orange-300 flex items-center gap-1"
              title={`${currentStreak} day repair streak active`}
            >
              <span>⚡</span>
              <span>{currentStreak}D</span>
            </span>
          )}

          {/* Difficulty Badge */}
          <span
            className={`font-mono text-[9px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider ${difficultyStyle}`}
          >
            {difficulty}
          </span>

          {/* User Tag */}
          <div className="hidden sm:flex items-center gap-1 font-mono text-[10px] text-slate-400">
            <span>OP:</span>
            <span className="font-semibold text-cyan-300">{username ?? 'TECH'}</span>
          </div>
        </div>
      </div>

      {/* Daily Challenge & Objective Banner */}
      <div className="flex items-center justify-between rounded-lg border border-cyan-800/40 bg-slate-900/80 px-3 py-1.5 text-xs text-slate-200">
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[10px] font-bold text-cyan-400 tracking-wider">DAILY CHALLENGE:</span>
          <span className="text-[11px] text-slate-300">Route power to all receivers</span>
        </div>

        {isCompletedToday && (
          <span className="font-mono text-[9px] font-bold text-emerald-400 bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-500/40 flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            COMPLETED
          </span>
        )}
      </div>

      {/* Community Restoration Status (compact) */}
      {communityGoal !== undefined && communityGoal > 0 && (
        <div className="flex flex-col gap-1 rounded-lg border border-slate-800/80 bg-slate-950/70 px-3 py-1.5 font-mono text-[10px]">
          <div className="flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
              COMMUNITY RESTORATION:
            </span>
            <span className="font-bold text-cyan-300">
              {communityRepairs ?? 0} / {communityGoal} ({Math.min(100, Math.round(((communityRepairs ?? 0) / communityGoal) * 100))}%)
            </span>
          </div>
          <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden border border-slate-800">
            <div
              className="h-full bg-gradient-to-r from-cyan-500 to-teal-400 glow-cyan-sm transition-all duration-500"
              style={{
                width: `${Math.min(100, Math.round(((communityRepairs ?? 0) / communityGoal) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Telemetry Bar: Receivers, Moves, Reset */}
      <div className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-slate-950/70 p-2 font-mono text-xs">
        {/* Receivers Progress */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-slate-400">RECEIVERS:</span>
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-cyan-400">
              {poweredReceivers} / {totalReceivers}
            </span>
            <div className="flex gap-1">
              {Array.from({ length: totalReceivers }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2.5 w-2.5 rounded-full border transition-all ${
                    i < poweredReceivers
                      ? 'border-cyan-400 bg-cyan-400 shadow-[0_0_8px_rgba(0,240,255,0.7)]'
                      : 'border-slate-700 bg-slate-900'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Moves Budget */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-slate-400">ENERGY:</span>
          <span
            className={`font-bold transition-colors ${
              isLowMoves ? 'animate-pulse text-orange-400' : 'text-slate-200'
            }`}
          >
            {movesRemaining} REMAINING
          </span>
        </div>

        {/* Reset Button */}
        <button
          type="button"
          onClick={onReset}
          className="flex cursor-pointer items-center gap-1 rounded border border-slate-700 bg-slate-800/90 px-2 py-1 text-[10px] font-bold text-slate-300 transition-colors hover:border-cyan-500/50 hover:bg-slate-700 hover:text-white active:scale-95"
          title="Reset puzzle to initial layout"
        >
          <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </svg>
          RESET
        </button>
      </div>
    </div>
  );
};

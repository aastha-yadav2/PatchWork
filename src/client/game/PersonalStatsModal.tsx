import { useEffect } from 'react';
import type { PersonalStats } from './statsStorage';

interface PersonalStatsModalProps {
  stats: PersonalStats;
  username?: string | null | undefined;
  onClose: () => void;
}

export const PersonalStatsModal = ({
  stats,
  username,
  onClose,
}: PersonalStatsModalProps) => {
  const historyEntries = Object.values(stats.completionHistory).sort(
    (a, b) => b.dateKey.localeCompare(a.dateKey)
  );

  // Handle Esc key to close dialog
  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="stats-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md animate-entrance overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-sm rounded-2xl border-2 border-cyan-500/50 bg-slate-900 p-4 sm:p-5 text-left font-mono text-slate-100 shadow-[0_0_35px_rgba(0,240,255,0.3)] flex flex-col gap-3.5 my-auto max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-cyan-900/50 pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md border border-cyan-500/40 bg-cyan-950 text-cyan-400">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 20v-6M6 20V10M18 20V4" />
              </svg>
            </div>
            <div>
              <h2 id="stats-modal-title" className="text-sm font-black tracking-wider text-white">
                OPERATOR TELEMETRY
              </h2>
              <span className="text-[9px] text-cyan-400/80">
                TECH: {username ?? 'UNREGISTERED_OPERATOR'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-400 hover:text-white hover:border-cyan-500/50 transition-colors"
            aria-label="Close statistics dialog"
          >
            ✕
          </button>
        </div>

        {/* Motivational Streak Banner */}
        <div className="rounded-lg bg-orange-950/40 border border-orange-500/30 p-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl">⚡</span>
            <div>
              <span className="block text-[10px] text-orange-400 font-bold uppercase tracking-wider">
                {stats.currentStreak > 0
                  ? `${stats.currentStreak} DAY STREAK`
                  : 'SIGNAL DORMANT'}
              </span>
              <span className="text-[9px] text-slate-300">
                {stats.currentStreak > 0
                  ? 'Keep the signal alive tomorrow'
                  : 'Complete today to activate your streak'}
              </span>
            </div>
          </div>
          <div className="text-right">
            <span className="block text-[9px] text-slate-400">BEST RECORD</span>
            <span className="text-xs font-bold text-orange-300">
              {stats.longestStreak} {stats.longestStreak === 1 ? 'DAY' : 'DAYS'}
            </span>
          </div>
        </div>

        {/* 6 Key Stats Grid */}
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-2 flex flex-col justify-between">
            <span className="text-[9px] text-slate-400 leading-tight">SECTORS REPAIRED</span>
            <span className="text-lg font-black text-white my-0.5">{stats.totalCompleted}</span>
            <span className="text-[8px] text-cyan-400">UNIQUE</span>
          </div>

          <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-2 flex flex-col justify-between">
            <span className="text-[9px] text-slate-400 leading-tight">BEST MOVES</span>
            <span className="text-lg font-black text-emerald-400 my-0.5">
              {stats.bestMoves !== null ? stats.bestMoves : '—'}
            </span>
            <span className="text-[8px] text-slate-500">LOWEST</span>
          </div>

          <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-2 flex flex-col justify-between">
            <span className="text-[9px] text-slate-400 leading-tight">RECEIVERS</span>
            <span className="text-lg font-black text-cyan-400 my-0.5">
              {stats.totalReceiversRestored}
            </span>
            <span className="text-[8px] text-slate-500">POWERED</span>
          </div>
        </div>

        {/* Secondary Info: Average Moves & Contributing */}
        <div className="grid grid-cols-2 gap-2 text-[10px]">
          <div className="rounded-lg bg-slate-950/60 border border-slate-800/80 p-2 flex justify-between items-center">
            <span className="text-slate-400">AVG ENERGY:</span>
            <strong className="text-white">
              {stats.averageMoves !== null ? `${stats.averageMoves} moves` : '—'}
            </strong>
          </div>

          <div className="rounded-lg bg-slate-950/60 border border-slate-800/80 p-2 flex justify-between items-center">
            <span className="text-slate-400">REPAIRS LOGGED:</span>
            <strong className="text-cyan-300">{stats.totalRepairsContributed}</strong>
          </div>
        </div>

        {/* Recent Completion History List (Last 3) */}
        {historyEntries.length > 0 && (
          <div className="flex flex-col gap-1">
            <span className="text-[9px] text-slate-400 tracking-wider uppercase">
              RECENT LOGGED REPAIRS
            </span>
            <div className="max-h-24 overflow-y-auto flex flex-col gap-1 pr-1">
              {historyEntries.slice(0, 3).map((entry) => (
                <div
                  key={entry.dateKey}
                  className="flex items-center justify-between rounded bg-slate-950/50 border border-slate-800/60 px-2 py-1 text-[10px]"
                >
                  <span className="text-slate-300 font-mono">{entry.dateKey}</span>
                  <span className="text-cyan-400">{entry.puzzleId.toUpperCase()}</span>
                  <span className="text-white font-bold">{entry.movesUsed} moves</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="w-full cursor-pointer rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-98 py-2.5 text-center text-xs font-bold text-slate-200 transition-colors border border-slate-700"
        >
          RETURN TO GRID
        </button>
      </div>
    </div>
  );
};

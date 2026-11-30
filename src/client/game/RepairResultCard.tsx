import { useState } from 'react';
import type { Difficulty } from './circuitTypes';
import { copyToClipboard, generateShareText, shareOrCopyResult } from './shareService';

interface RepairResultCardProps {
  sector: string;
  dateKey: string;
  difficulty: Difficulty;
  movesUsed: number;
  moveLimit: number;
  solutionMoves?: number | undefined;
  poweredReceivers: number;
  totalReceivers: number;
  currentStreak?: number | undefined;
  onOpenStats?: (() => void) | undefined;
}

export const RepairResultCard = ({
  sector,
  dateKey,
  difficulty,
  movesUsed,
  moveLimit,
  solutionMoves,
  poweredReceivers,
  totalReceivers,
  currentStreak,
  onOpenStats,
}: RepairResultCardProps) => {
  const [feedback, setFeedback] = useState<string | null>(null);

  const cleanSector = sector.replace(/^SECTOR\s*\/\/\s*/i, '');
  const isOptimal = solutionMoves !== undefined && movesUsed <= solutionMoves;
  const moveDelta = solutionMoves !== undefined ? movesUsed - solutionMoves : null;

  const handleShare = async () => {
    const outcome = await shareOrCopyResult({
      sector,
      dateKey,
      difficulty,
      movesUsed,
      moveLimit,
      solutionMoves,
      poweredReceivers,
      totalReceivers,
      currentStreak,
    });

    if (outcome.method === 'share') {
      setFeedback('TRANSMISSION SENT');
    } else if (outcome.method === 'clipboard') {
      setFeedback('COPIED TO CLIPBOARD');
    } else if (outcome.error) {
      setFeedback(outcome.error);
    }

    setTimeout(() => setFeedback(null), 3000);
  };

  const handleCopy = async () => {
    const text = generateShareText({
      sector,
      dateKey,
      difficulty,
      movesUsed,
      moveLimit,
      solutionMoves,
      poweredReceivers,
      totalReceivers,
      currentStreak,
    });

    const success = await copyToClipboard(text);
    if (success) {
      setFeedback('COPIED TO CLIPBOARD // READY TO BROADCAST');
    } else {
      setFeedback('CLIPBOARD ACCESS DENIED');
    }

    setTimeout(() => setFeedback(null), 3000);
  };

  return (
    <div className="w-full rounded-xl border border-cyan-800/60 bg-slate-950/95 p-3.5 sm:p-4 text-left font-mono shadow-[0_0_25px_rgba(0,240,255,0.15)] flex flex-col gap-2.5">
      {/* Top Card Header */}
      <div className="flex items-center justify-between border-b border-cyan-950 pb-2">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
          <span className="text-[10px] tracking-wider text-cyan-400 font-bold uppercase">
            DIAGNOSTIC REPORT // {dateKey}
          </span>
        </div>
        <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800/50 uppercase">
          {difficulty}
        </span>
      </div>

      {/* Main Signal Restored Banner */}
      <div className="flex items-center justify-between bg-cyan-950/40 rounded-lg p-2.5 border border-cyan-900/40">
        <div>
          <span className="block text-[9px] text-slate-400">TARGET SECTOR</span>
          <span className="text-sm sm:text-base font-black text-white tracking-wider">
            SECTOR {cleanSector}
          </span>
        </div>
        <div className="text-right">
          <span className="block text-[9px] text-slate-400">CIRCUIT STATUS</span>
          <span className="text-xs sm:text-sm font-bold text-emerald-400 tracking-wide flex items-center justify-end gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            SIGNAL RESTORED
          </span>
        </div>
      </div>

      {/* Metric Grid */}
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-slate-900/80 border border-slate-800/80 p-2">
          <span className="block text-[9px] text-slate-400">ENERGY USED</span>
          <span className="text-sm font-black text-white">{movesUsed}</span>
          <span className="block text-[8px] text-slate-500">MAX: {moveLimit}</span>
        </div>

        <div className="rounded-lg bg-slate-900/80 border border-slate-800/80 p-2">
          <span className="block text-[9px] text-slate-400">RECEIVERS</span>
          <span className="text-sm font-black text-cyan-400">
            {poweredReceivers} / {totalReceivers}
          </span>
          <span className="block text-[8px] text-slate-500">100% POWER</span>
        </div>

        <div className="rounded-lg bg-slate-900/80 border border-slate-800/80 p-2">
          <span className="block text-[9px] text-slate-400">EFFICIENCY</span>
          {isOptimal ? (
            <span className="text-xs sm:text-sm font-black text-emerald-400 glow-emerald-sm">
              OPTIMAL
            </span>
          ) : moveDelta !== null ? (
            <span className="text-xs sm:text-sm font-black text-amber-400">
              +{moveDelta}
            </span>
          ) : (
            <span className="text-xs sm:text-sm font-bold text-slate-300">CLEAR</span>
          )}
          <span className="block text-[8px] text-slate-500">
            {solutionMoves ? `PAR: ${solutionMoves}` : 'VERIFIED'}
          </span>
        </div>
      </div>

      {/* Streak Callout if active */}
      {currentStreak !== undefined && currentStreak > 0 && (
        <div className="flex items-center justify-between rounded-lg bg-orange-950/30 border border-orange-500/30 px-2.5 py-1.5 text-[10px]">
          <span className="text-orange-300 flex items-center gap-1.5">
            <span className="text-xs">⚡</span>
            <span>STREAK: <strong>{currentStreak} {currentStreak === 1 ? 'DAY' : 'DAYS'}</strong></span>
          </span>
          {onOpenStats && (
            <button
              type="button"
              onClick={onOpenStats}
              className="text-cyan-400 hover:text-cyan-300 underline cursor-pointer text-[9px]"
            >
              VIEW STATS
            </button>
          )}
        </div>
      )}

      {/* Feedback banner */}
      {feedback && (
        <div className="text-center rounded bg-cyan-950/80 border border-cyan-400/60 text-cyan-300 text-[10px] py-1 font-bold animate-pulse">
          {feedback}
        </div>
      )}

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => void handleShare()}
          className="flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 hover:bg-cyan-500/30 active:scale-95 text-cyan-200 py-2 text-xs font-bold transition-all cursor-pointer shadow-[0_0_12px_rgba(0,240,255,0.2)]"
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <circle cx="18" cy="5" r="3" />
            <circle cx="6" cy="12" r="3" />
            <circle cx="18" cy="19" r="3" />
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
          </svg>
          SHARE
        </button>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="flex items-center justify-center gap-1.5 rounded-lg bg-slate-800/90 border border-slate-700 hover:bg-slate-700 active:scale-95 text-slate-200 py-2 text-xs font-bold transition-all cursor-pointer"
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
          COPY
        </button>
      </div>
    </div>
  );
};

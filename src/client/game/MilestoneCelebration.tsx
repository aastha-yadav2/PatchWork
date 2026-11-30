import { useState } from 'react';
import type { MilestoneInfo } from '../../shared/community';

interface MilestoneCelebrationProps {
  milestone: MilestoneInfo;
  dateKey: string;
  uniqueContributors?: number | undefined;
}

const CELEBRATION_PREFIX = 'patchwork_milestone_seen_';

export const MilestoneCelebration = ({
  milestone,
  dateKey,
  uniqueContributors = 0,
}: MilestoneCelebrationProps) => {
  // Only celebrate tiers 1 through 4 (above 0% baseline)
  const isEligible = milestone.tier >= 1;
  const storageKey = `${CELEBRATION_PREFIX}${dateKey}_tier_${milestone.tier}`;

  const [dismissed, setDismissed] = useState(() => {
    if (!isEligible) return true;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(storageKey) === '1';
      }
    } catch {
      // ignore
    }
    return false;
  });

  if (!isEligible || dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(storageKey, '1');
      }
    } catch {
      // ignore
    }
  };

  return (
    <div
      role="alert"
      className="w-full rounded-xl border border-cyan-400/80 bg-gradient-to-r from-cyan-950/90 via-slate-900/90 to-teal-950/90 p-3 text-left font-mono text-xs shadow-[0_0_20px_rgba(0,240,255,0.25)] animate-entrance flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-400/50 bg-cyan-950 text-cyan-300 glow-cyan-sm">
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        </div>

        <div>
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] font-bold text-cyan-400 tracking-wider uppercase">
              COMMUNITY MILESTONE REACHED
            </span>
            <span className="text-[8px] bg-cyan-950 px-1 py-0.2 rounded border border-cyan-800 text-cyan-300">
              {milestone.percent}%
            </span>
          </div>
          <p className="text-white font-bold text-xs mt-0.5">
            {milestone.label.toUpperCase()}
          </p>
          <span className="text-[10px] text-slate-300">
            Achieved collectively by {uniqueContributors} community operators.
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={handleDismiss}
        className="shrink-0 cursor-pointer rounded border border-cyan-800/60 bg-slate-800/80 px-2 py-1 text-[10px] font-bold text-cyan-300 hover:bg-cyan-950 hover:text-white transition-colors"
        aria-label="Dismiss community milestone celebration"
      >
        DISMISS
      </button>
    </div>
  );
};

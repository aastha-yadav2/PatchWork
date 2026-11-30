import { calculateMilestone, DEFAULT_COMMUNITY_GOAL } from '../../shared/community';

interface CommunityRestorationMeterProps {
  totalRepairs?: number | undefined;
  goal?: number | undefined;
  uniqueContributors?: number | undefined;
  loading?: boolean | undefined;
  error?: string | null | undefined;
  compact?: boolean | undefined;
  onRetry?: (() => void | Promise<void>) | undefined;
}

export const CommunityRestorationMeter = ({
  totalRepairs = 0,
  goal = DEFAULT_COMMUNITY_GOAL,
  uniqueContributors = 0,
  loading = false,
  error = null,
  compact = false,
  onRetry,
}: CommunityRestorationMeterProps) => {
  const milestone = calculateMilestone(totalRepairs, goal);

  if (loading) {
    return (
      <div className={`w-full bg-slate-900/60 rounded-xl border border-slate-800 p-2.5 sm:p-3 flex flex-col gap-1.5 animate-pulse`}>
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
          <span className="w-32 h-3 bg-slate-800 rounded" />
          <span className="w-16 h-3 bg-slate-800 rounded" />
        </div>
        <div className="w-full bg-slate-950 h-2 sm:h-2.5 rounded-full overflow-hidden p-0.5 border border-slate-800">
          <div className="h-full bg-slate-800 rounded-full w-1/3" />
        </div>
        <div className="flex items-center justify-between text-[9px] font-mono text-slate-500">
          <span className="w-24 h-2.5 bg-slate-800 rounded" />
          <span className="w-20 h-2.5 bg-slate-800 rounded" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full bg-slate-900/50 rounded-xl border border-slate-800/80 p-2.5 sm:p-3 flex items-center justify-between font-mono text-[10px] text-slate-400">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-500/70" />
          <span>COMMUNITY RESTORATION // TELEMETRY OFFLINE</span>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="cursor-pointer text-cyan-400 hover:text-cyan-300 underline font-bold"
          >
            RETRY
          </button>
        )}
      </div>
    );
  }

  const isRestored = milestone.isRestored;

  if (compact) {
    return (
      <div className="w-full flex flex-col gap-1 font-mono text-[10px]">
        <div className="flex items-center justify-between">
          <span className="text-slate-400">COMMUNITY RESTORATION:</span>
          <span className="font-bold text-cyan-300">
            {totalRepairs} / {goal} ({milestone.percent}%)
          </span>
        </div>
        <div className="w-full bg-slate-950 h-1.5 rounded-full overflow-hidden border border-slate-800">
          <div
            className={`h-full transition-all duration-500 ${
              isRestored
                ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
                : 'bg-gradient-to-r from-cyan-500 to-teal-400 glow-cyan-sm'
            }`}
            style={{ width: `${milestone.percent}%` }}
          />
        </div>
      </div>
    );
  }

  return (
    <section className="w-full bg-slate-900/70 rounded-xl border border-cyan-900/40 p-2.5 sm:p-3 flex flex-col gap-1.5 relative overflow-hidden backdrop-blur-sm">
      {/* Background ambient glow if restored */}
      {isRestored && (
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-emerald-500/10 via-cyan-500/10 to-teal-500/10"
          aria-hidden="true"
        />
      )}

      {/* Header bar */}
      <div className="flex items-center justify-between text-[11px] font-mono">
        <div className="flex items-center gap-1.5">
          <span className="text-slate-200 font-bold tracking-wide">COMMUNITY RESTORATION</span>
          <span
            className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold border uppercase tracking-wider ${
              isRestored
                ? 'bg-emerald-950 text-emerald-300 border-emerald-500/50 shadow-[0_0_8px_rgba(52,211,153,0.4)]'
                : milestone.percent >= 50
                  ? 'bg-cyan-950 text-cyan-300 border-cyan-500/40'
                  : 'bg-slate-800 text-slate-300 border-slate-700'
            }`}
          >
            {milestone.label}
          </span>
        </div>
        <span className="text-cyan-400 font-bold tracking-wider">
          {totalRepairs} / {goal} ({milestone.percent}%)
        </span>
      </div>

      {/* Segmented Progress Bar (clamped to max 100% visually) */}
      <div className="w-full bg-slate-950 h-2.5 rounded-full overflow-hidden p-0.5 border border-slate-800 flex gap-0.5">
        <div
          className={`h-full rounded-full transition-all duration-700 ${
            isRestored
              ? 'bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 shadow-[0_0_12px_rgba(52,211,153,0.8)]'
              : 'bg-gradient-to-r from-cyan-500 via-teal-400 to-cyan-300 glow-cyan-sm'
          }`}
          style={{ width: `${milestone.percent}%` }}
        />
      </div>

      {/* Telemetry subline */}
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 pt-0.5">
        <span>
          {isRestored ? (
            <strong className="text-emerald-400 font-bold tracking-wide">SECTOR 100% OPERATIONAL</strong>
          ) : (
            <>
              REMAINING: <strong className="text-slate-200">{milestone.remaining} REPAIRS</strong>
            </>
          )}
        </span>
        <span>
          CONTRIBUTORS: <strong className="text-cyan-300">{uniqueContributors} PLAYERS</strong>
        </span>
      </div>
    </section>
  );
};

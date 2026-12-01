import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { context } from '@devvit/web/client';
import { CircuitBoard } from './CircuitBoard';
import { simulateCircuit } from './circuitLogic';
import type { PuzzleConfig } from './circuitTypes';
import { getCycleNumber, getDailyPuzzle, getUtcDateKey } from './dailyEngine';
import { getDailyCompletion, saveDailyCompletion } from './completionStorage';
import { GameHUD } from './GameHUD';
import {
  createInitialLifecycleState,
  puzzleLifecycleReducer,
} from './puzzleLifecycle';
import { useCommunityRestoration } from './communityService';
import { CommunityRestorationMeter } from './CommunityRestorationMeter';
import {
  loadPersonalStats,
  recordConfirmedCommunityContribution,
  recordPersonalCompletion,
} from './statsStorage';
import { RepairResultCard } from './RepairResultCard';
import { PersonalStatsModal } from './PersonalStatsModal';
import { MilestoneCelebration } from './MilestoneCelebration';
import { calculateMilestone } from '../../shared/community';

interface PatchworkGameProps {
  initialPuzzle?: PuzzleConfig | null | undefined;
}

function resolveDailyPuzzleSafely(provided?: PuzzleConfig | null): {
  puzzle: PuzzleConfig | null | undefined;
  errorMessage: string | null;
} {
  if (provided !== undefined) {
    return { puzzle: provided, errorMessage: null };
  }
  try {
    return { puzzle: getDailyPuzzle(), errorMessage: null };
  } catch (err) {
    return {
      puzzle: null,
      errorMessage:
        err instanceof Error ? err.message : 'Unable to load daily sector puzzle.',
    };
  }
}

export const PatchworkGame = ({ initialPuzzle }: PatchworkGameProps = {}) => {
  // Deterministic daily puzzle metadata locked for this session
  const dateKey = useMemo(() => getUtcDateKey(), []);
  const cycleNumber = useMemo(() => getCycleNumber(), []);
  const username = context?.username ?? null;

  const [personalStats, setPersonalStats] = useState(() => loadPersonalStats());
  const [showStatsModal, setShowStatsModal] = useState(false);

  const {
    status: communityStatus,
    loading: communityLoading,
    error: communityError,
    contributionResult,
    isSubmitting: isSubmittingContribution,
    submitContribution,
    refresh: refreshCommunity,
  } = useCommunityRestoration(dateKey);

  const [lifecycle, dispatch] = useReducer(
    puzzleLifecycleReducer,
    undefined,
    () => {
      const existingRecord = getDailyCompletion(dateKey);
      const { puzzle, errorMessage } = resolveDailyPuzzleSafely(initialPuzzle);
      return createInitialLifecycleState({
        puzzle,
        dateKey,
        isCompletedToday: existingRecord?.completed ?? false,
        errorMessage,
      });
    }
  );

  // Sync if an externally supplied initialPuzzle transitions from unavailable to ready
  useEffect(() => {
    if (initialPuzzle === undefined) return;
    const existingRecord = getDailyCompletion(dateKey);
    dispatch({
      type: 'PUZZLE_READY',
      puzzle: initialPuzzle,
      dateKey,
      isCompletedToday: existingRecord?.completed ?? false,
    });
  }, [initialPuzzle, dateKey]);

  const {
    phase,
    puzzle: activePuzzle,
    tiles,
    movesUsed,
    isCompletedToday,
    errorMessage,
    winEventSeq,
  } = lifecycle;

  // Derive live electricity simulation from current tile states
  const simulation = useMemo(() => {
    if (!activePuzzle || tiles.length === 0) {
      return {
        poweredTileIds: new Set<string>(),
        activePorts: new Map<string, number>(),
        poweredReceivers: 0,
        totalReceivers: 0,
        isAllPowered: false,
        powerSourceId: null,
      };
    }
    return simulateCircuit(tiles, activePuzzle.gridSize);
  }, [tiles, activePuzzle]);

  // Execute victory persistence & community contribution outside reducer (StrictMode-safe)
  const lastHandledWinSeqRef = useRef(0);
  useEffect(() => {
    if (
      phase !== 'won' ||
      !activePuzzle ||
      winEventSeq === 0 ||
      winEventSeq === lastHandledWinSeqRef.current
    ) {
      return;
    }
    lastHandledWinSeqRef.current = winEventSeq;

    const record = {
      dateKey,
      puzzleId: activePuzzle.id,
      completed: true,
      movesUsed,
      completedAt: new Date().toISOString(),
      receiversRestored: simulation.totalReceivers,
      communityContributed: false,
    };

    saveDailyCompletion(record);
    const updatedStats = recordPersonalCompletion(record);
    setPersonalStats(updatedStats);

    void submitContribution(movesUsed, activePuzzle.id).then((result) => {
      if (result && result.status === 'success' && result.contributed) {
        const confirmedStats = recordConfirmedCommunityContribution(dateKey);
        setPersonalStats(confirmedStats);
      }
    });
  }, [
    phase,
    activePuzzle,
    winEventSeq,
    dateKey,
    movesUsed,
    simulation.totalReceivers,
    submitContribution,
  ]);

  // Handle tile rotation with atomic reducer dispatch
  const handleRotateTile = useCallback((tileId: string) => {
    dispatch({ type: 'ROTATE_TILE', tileId });
  }, []);

  // Reset puzzle to initial scrambled layout (retains current daily challenge)
  const handleReset = useCallback(() => {
    dispatch({ type: 'RESET_PUZZLE' });
  }, []);

  // Retry puzzle initialization if loading failed
  const handleRetryLoad = useCallback(() => {
    dispatch({ type: 'RETRY_LOAD', dateKey });
    const { puzzle, errorMessage: retryError } = resolveDailyPuzzleSafely(initialPuzzle);
    if (retryError || !puzzle) {
      dispatch({
        type: 'PUZZLE_FAILED',
        errorMessage: retryError ?? 'Unable to load daily sector puzzle.',
      });
      return;
    }
    const existingRecord = getDailyCompletion(dateKey);
    dispatch({
      type: 'PUZZLE_READY',
      puzzle,
      dateKey,
      isCompletedToday: existingRecord?.completed ?? false,
    });
  }, [dateKey, initialPuzzle]);

  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-between overflow-x-hidden bg-grid-pattern p-3 text-slate-100 select-none sm:p-5">
      {/* Background ambient lighting */}
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-cyan-500/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative z-10 my-auto flex w-full max-w-lg flex-col items-center gap-3">
        {/* HUD */}
        <GameHUD
          sector={activePuzzle?.sector ?? 'SECTOR // SYNCING'}
          difficulty={activePuzzle?.difficulty ?? 'NORMAL'}
          dateKey={dateKey}
          cycleNumber={cycleNumber}
          isCompletedToday={isCompletedToday}
          poweredReceivers={simulation.poweredReceivers}
          totalReceivers={simulation.totalReceivers}
          movesUsed={movesUsed}
          moveLimit={activePuzzle?.moveLimit ?? 0}
          onReset={handleReset}
          username={username}
          communityRepairs={communityStatus?.totalRepairs}
          communityGoal={communityStatus?.goal}
          currentStreak={personalStats.currentStreak}
        />

        {/* 5x5 Circuit Grid Board / Explicit Loading & Error States */}
        {phase === 'loading' ? (
          <div
            role="status"
            aria-live="polite"
            className="circuit-board-chassis relative mx-auto flex aspect-square w-full max-w-[420px] shrink-0 flex-col items-center justify-center gap-3 rounded-2xl p-6 text-center"
          >
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-cyan-500/30 border-t-[#00e5ff]" />
            <span className="font-mono text-xs font-bold tracking-widest text-[#00e5ff]">
              CONNECTING TO SECTOR...
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              INITIALIZING DAILY CIRCUIT MATRIX
            </span>
          </div>
        ) : phase === 'error' || !activePuzzle ? (
          <div
            role="alert"
            className="circuit-board-chassis relative mx-auto flex aspect-square w-full max-w-[420px] shrink-0 flex-col items-center justify-center gap-3 rounded-2xl p-6 text-center"
          >
            <span className="font-mono text-xs font-bold tracking-widest text-orange-400">
              SECTOR LINK FAILED
            </span>
            <p className="max-w-xs font-mono text-[11px] leading-relaxed text-slate-300">
              {errorMessage ?? 'Unable to initialize today’s circuit grid.'}
            </p>
            <button
              type="button"
              onClick={handleRetryLoad}
              className="cursor-pointer rounded-lg border border-[#00e5ff]/60 bg-cyan-950/80 px-4 py-2 font-mono text-xs font-bold tracking-wider text-[#00e5ff] transition-colors hover:bg-cyan-900/80"
            >
              RETRY CONNECTION
            </button>
          </div>
        ) : (
          <CircuitBoard
            tiles={tiles}
            poweredTileIds={simulation.poweredTileIds}
            activePorts={simulation.activePorts}
            onRotateTile={handleRotateTile}
            disabled={phase !== 'playing'}
          />
        )}

        {/* Footer info */}
        <div className="flex w-full max-w-[440px] items-center justify-between border-t border-slate-800/60 pt-2 font-mono text-[10px] text-slate-500">
          <span>Click any wire tile to rotate 90° clockwise</span>
          <span>{dateKey} · CYCLE #{cycleNumber}</span>
        </div>
      </div>

      {/* VICTORY OVERLAY MODAL */}
      {phase === 'won' && activePuzzle && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="victory-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md animate-entrance overflow-y-auto"
        >
          <div className="relative w-full max-w-sm rounded-2xl border-2 border-cyan-400 bg-slate-900 p-5 sm:p-6 text-center shadow-[0_0_40px_rgba(0,240,255,0.4)] my-auto max-h-[92vh] overflow-y-auto">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-cyan-400 bg-cyan-950 text-cyan-300 glow-cyan-md">
              <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>

            <span className="font-mono text-xs font-bold tracking-widest text-cyan-400">SIGNAL SYNCHRONIZED</span>
            <h2 id="victory-modal-title" className="mt-1 text-2xl font-black text-white text-glow-cyan">NETWORK RESTORED!</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              All {simulation.totalReceivers} sector receivers are fully powered. Daily challenge completed for {dateKey}.
            </p>

            {/* Diagnostic Report Card with Share, Copy, and Efficiency */}
            <div className="my-3">
              <RepairResultCard
                sector={activePuzzle.sector}
                dateKey={dateKey}
                difficulty={activePuzzle.difficulty}
                movesUsed={movesUsed}
                moveLimit={activePuzzle.moveLimit}
                solutionMoves={activePuzzle.solutionMoves}
                poweredReceivers={simulation.poweredReceivers}
                totalReceivers={simulation.totalReceivers}
                currentStreak={personalStats.currentStreak}
                onOpenStats={() => setShowStatsModal(true)}
              />
            </div>

            {/* Community Milestone Celebration Banner */}
            {communityStatus && !communityLoading && !communityError && (
              <div className="my-2">
                <MilestoneCelebration
                  milestone={calculateMilestone(communityStatus.totalRepairs, communityStatus.goal)}
                  dateKey={dateKey}
                  uniqueContributors={communityStatus.uniqueContributors}
                />
              </div>
            )}

            {/* Community Contribution Feedback & Meter */}
            <div className="my-3 rounded-lg border border-cyan-800/50 bg-slate-950/90 p-3 text-left font-mono">
              <div className="flex items-center justify-between text-[10px] mb-1.5">
                <span className="text-slate-400 font-bold flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
                  COMMUNITY IMPACT
                </span>
                {isSubmittingContribution ? (
                  <span className="text-cyan-300 animate-pulse text-[9px]">TRANSMITTING...</span>
                ) : contributionResult?.status === 'success' ? (
                  <span className="text-emerald-400 font-bold text-[9px] bg-emerald-950/80 px-1.5 py-0.5 rounded border border-emerald-500/40">
                    +1 REPAIR LOGGED
                  </span>
                ) : contributionResult?.status === 'already_contributed' || contributionResult?.duplicate ? (
                  <span className="text-cyan-400 text-[9px] bg-cyan-950/80 px-1.5 py-0.5 rounded border border-cyan-500/40">
                    REPAIR ALREADY RECORDED
                  </span>
                ) : communityError ? (
                  <span className="text-amber-400 text-[9px] bg-amber-950/80 px-1.5 py-0.5 rounded border border-amber-500/40">
                    TELEMETRY OFFLINE
                  </span>
                ) : (
                  <span className="text-cyan-300 text-[9px]">GRID SYNCED</span>
                )}
              </div>

              <CommunityRestorationMeter
                totalRepairs={communityStatus?.totalRepairs}
                goal={communityStatus?.goal}
                uniqueContributors={communityStatus?.uniqueContributors}
                loading={communityLoading && !communityStatus}
                error={communityError}
                compact={true}
                onRetry={refreshCommunity}
              />
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="w-full cursor-pointer rounded-lg bg-gradient-to-r from-cyan-500 to-teal-400 py-3 font-mono text-sm font-bold tracking-wider text-slate-950 transition-all hover:from-cyan-400 hover:to-teal-300 active:scale-98 shadow-[0_0_20px_rgba(0,240,255,0.4)]"
            >
              PLAY AGAIN (OPTIMIZE MOVES)
            </button>
          </div>
        </div>
      )}

      {/* DEFEAT OVERLAY MODAL */}
      {phase === 'lost' && activePuzzle && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="defeat-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md animate-entrance overflow-y-auto"
        >
          <div className="relative w-full max-w-sm rounded-2xl border-2 border-orange-500 bg-slate-900 p-5 sm:p-6 text-center shadow-[0_0_40px_rgba(255,115,0,0.3)] my-auto max-h-[92vh] overflow-y-auto">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-orange-500 bg-orange-950/70 text-orange-400 glow-orange-sm">
              <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" strokeLinecap="round" />
                <line x1="12" y1="16" x2="12.01" y2="16" strokeLinecap="round" />
              </svg>
            </div>

            <span className="font-mono text-xs font-bold tracking-widest text-orange-400">ENERGY DEPLETED</span>
            <h2 id="defeat-modal-title" className="mt-1 text-2xl font-black text-white">GRID SHUTDOWN</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              The move budget reached zero before all receivers could be energized. The circuit remains broken.
            </p>

            <div className="my-4 grid grid-cols-2 gap-2 rounded-lg border border-slate-800 bg-slate-950/80 p-3 font-mono text-xs">
              <div>
                <span className="block text-[10px] text-slate-400">ENERGY USED</span>
                <span className="text-lg font-bold text-orange-400">
                  {movesUsed} / {activePuzzle.moveLimit}
                </span>
              </div>
              <div>
                <span className="block text-[10px] text-slate-400">RECEIVERS</span>
                <span className="text-lg font-bold text-slate-300">
                  {simulation.poweredReceivers} / {simulation.totalReceivers}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="w-full cursor-pointer rounded-lg bg-gradient-to-r from-orange-500 to-amber-500 py-3 font-mono text-sm font-bold tracking-wider text-slate-950 transition-all hover:from-orange-400 hover:to-amber-400 active:scale-98 shadow-[0_0_20px_rgba(255,115,0,0.35)]"
            >
              RETRY SECTOR REPAIR
            </button>
          </div>
        </div>
      )}

      {/* Operator Personal Statistics Modal */}
      {showStatsModal && (
        <PersonalStatsModal
          stats={personalStats}
          username={username}
          onClose={() => setShowStatsModal(false)}
        />
      )}
    </div>
  );
};

import { useCallback, useMemo, useState } from 'react';
import { context } from '@devvit/web/client';
import { CircuitBoard } from './CircuitBoard';
import { calculateRotatedMask, simulateCircuit } from './circuitLogic';
import type { GameStatus, TileData } from './circuitTypes';
import { getCycleNumber, getDailyPuzzle, getUtcDateKey } from './dailyEngine';
import { getDailyCompletion, saveDailyCompletion } from './completionStorage';
import { GameHUD } from './GameHUD';
import { initializePuzzle } from './puzzleData';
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

interface GameState {
  tiles: TileData[];
  movesUsed: number;
  gameStatus: GameStatus;
  isCompletedToday: boolean;
}

export const PatchworkGame = () => {
  // Deterministic daily puzzle resolved based on UTC date
  const dailyPuzzle = useMemo(() => getDailyPuzzle(), []);
  const dateKey = useMemo(() => getUtcDateKey(), []);
  const cycleNumber = useMemo(() => getCycleNumber(), []);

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

  const [gameState, setGameState] = useState<GameState>(() => {
    const existingRecord = getDailyCompletion(dateKey);
    return {
      tiles: initializePuzzle(dailyPuzzle),
      movesUsed: 0,
      gameStatus: 'playing',
      isCompletedToday: existingRecord?.completed ?? false,
    };
  });

  const { tiles, movesUsed, gameStatus, isCompletedToday } = gameState;

  // Derive live electricity simulation from current tile states
  const simulation = useMemo(
    () => simulateCircuit(tiles, dailyPuzzle.gridSize),
    [tiles, dailyPuzzle.gridSize]
  );

  // Handle tile rotation with atomic functional state update to prevent race conditions on rapid clicking
  const handleRotateTile = useCallback(
    (tileId: string) => {
      setGameState((prev) => {
        if (prev.gameStatus !== 'playing') return prev;

        const tileIndex = prev.tiles.findIndex((t) => t.id === tileId);
        if (tileIndex === -1) return prev;

        const targetTile = prev.tiles[tileIndex];
        if (!targetTile || !targetTile.isRotatable) return prev;

        const newRotation = (targetTile.rotation + 90) % 360;
        const newMask = calculateRotatedMask(targetTile.baseMask, newRotation);

        const nextTiles = [...prev.tiles];
        nextTiles[tileIndex] = {
          ...targetTile,
          rotation: newRotation,
          currentMask: newMask,
        };

        const nextMovesUsed = prev.movesUsed + 1;
        const nextSim = simulateCircuit(nextTiles, dailyPuzzle.gridSize);

        let nextStatus: GameStatus = 'playing';
        let completedToday = prev.isCompletedToday;

        if (nextSim.isAllPowered) {
          nextStatus = 'won';
          completedToday = true;
          const record = {
            dateKey,
            puzzleId: dailyPuzzle.id,
            completed: true,
            movesUsed: nextMovesUsed,
            completedAt: new Date().toISOString(),
            receiversRestored: nextSim.totalReceivers,
            communityContributed: false,
          };
          // Persist daily completion record
          saveDailyCompletion(record);
          // Update personal statistics & deterministic streaks
          const updatedStats = recordPersonalCompletion(record);
          setPersonalStats(updatedStats);
          // Dispatch community restoration contribution and confirm only on verified success
          void submitContribution(nextMovesUsed, dailyPuzzle.id).then((result) => {
            if (result && result.status === 'success' && result.contributed) {
              const confirmedStats = recordConfirmedCommunityContribution(dateKey);
              setPersonalStats(confirmedStats);
            }
          });
        } else if (nextMovesUsed >= dailyPuzzle.moveLimit) {
          nextStatus = 'lost';
        }

        return {
          tiles: nextTiles,
          movesUsed: nextMovesUsed,
          gameStatus: nextStatus,
          isCompletedToday: completedToday,
        };
      });
    },
    [dailyPuzzle.gridSize, dailyPuzzle.id, dailyPuzzle.moveLimit, dateKey, submitContribution]
  );

  // Reset puzzle to initial scrambled layout (retains current daily challenge)
  const handleReset = useCallback(() => {
    setGameState((prev) => ({
      tiles: initializePuzzle(dailyPuzzle),
      movesUsed: 0,
      gameStatus: 'playing',
      isCompletedToday: prev.isCompletedToday,
    }));
  }, [dailyPuzzle]);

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
          sector={dailyPuzzle.sector}
          difficulty={dailyPuzzle.difficulty}
          dateKey={dateKey}
          cycleNumber={cycleNumber}
          isCompletedToday={isCompletedToday}
          poweredReceivers={simulation.poweredReceivers}
          totalReceivers={simulation.totalReceivers}
          movesUsed={movesUsed}
          moveLimit={dailyPuzzle.moveLimit}
          onReset={handleReset}
          username={context.username}
          communityRepairs={communityStatus?.totalRepairs}
          communityGoal={communityStatus?.goal}
          currentStreak={personalStats.currentStreak}
        />

        {/* 5x5 Circuit Grid Board */}
        <CircuitBoard
          tiles={tiles}
          poweredTileIds={simulation.poweredTileIds}
          activePorts={simulation.activePorts}
          onRotateTile={handleRotateTile}
          disabled={gameStatus !== 'playing'}
        />

        {/* Footer info */}
        <div className="flex w-full max-w-[440px] items-center justify-between border-t border-slate-800/60 pt-2 font-mono text-[10px] text-slate-500">
          <span>Click any wire tile to rotate 90° clockwise</span>
          <span>{dateKey} · CYCLE #{cycleNumber}</span>
        </div>
      </div>

      {/* VICTORY OVERLAY MODAL */}
      {gameStatus === 'won' && (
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
                sector={dailyPuzzle.sector}
                dateKey={dateKey}
                difficulty={dailyPuzzle.difficulty}
                movesUsed={movesUsed}
                moveLimit={dailyPuzzle.moveLimit}
                solutionMoves={dailyPuzzle.solutionMoves}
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
      {gameStatus === 'lost' && (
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
                  {movesUsed} / {dailyPuzzle.moveLimit}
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
          username={context.username}
          onClose={() => setShowStatsModal(false)}
        />
      )}
    </div>
  );
};

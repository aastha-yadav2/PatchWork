import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { getCycleNumber, getDailyPuzzle, getUtcDateKey } from './game/dailyEngine';
import { useCommunityRestoration } from './game/communityService';
import { CommunityRestorationMeter } from './game/CommunityRestorationMeter';
import { loadPersonalStats } from './game/statsStorage';
import { PersonalStatsModal } from './game/PersonalStatsModal';
import { MilestoneCelebration } from './game/MilestoneCelebration';
import { calculateMilestone } from '../shared/community';
import { ErrorBoundary } from './game/ErrorBoundary';

export const Splash = () => {
  const username = context?.username ?? null;
  const dailyPuzzle = getDailyPuzzle();
  const cycleNumber = getCycleNumber();
  const dateKey = getUtcDateKey();

  const [showStatsModal, setShowStatsModal] = useState(false);
  const stats = useMemo(() => loadPersonalStats(), []);

  const { status, loading, error, refresh } = useCommunityRestoration(dateKey);

  return (
    <div className="relative min-h-screen w-full bg-grid-pattern text-slate-100 flex flex-col justify-between items-center p-3 sm:p-5 select-none overflow-x-hidden font-sans">
      {/* Background ambient lighting */}
      <div
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-64 bg-cyan-500/10 rounded-full blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-0 right-10 w-60 h-60 bg-orange-500/5 rounded-full blur-3xl"
        aria-hidden="true"
      />

      {/* Main Container */}
      <div className="animate-entrance relative z-10 w-full max-w-lg flex flex-col items-center gap-3.5 sm:gap-4 my-auto">
        
        {/* 1. TOP IDENTITY BAR */}
        <header className="w-full flex items-center justify-between border-b border-cyan-900/40 pb-2.5">
          <div className="flex items-center gap-2">
            {/* Circuit Node Icon */}
            <div className="relative flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-md bg-cyan-950/70 border border-cyan-500/40 glow-cyan-sm">
              <svg
                className="w-4 h-4 text-cyan-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="7" y="7" width="10" height="10" rx="2" />
                <path d="M7 12H2" />
                <path d="M22 12h-5" />
                <path d="M12 7V2" />
                <path d="M12 22v-5" />
                <circle cx="12" cy="12" r="2" fill="currentColor" />
              </svg>
              <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 bg-orange-400 rounded-full glow-orange-sm" />
            </div>

            <div className="flex flex-col">
              <span className="font-mono text-sm sm:text-base font-black tracking-[0.2em] text-white flex items-center gap-1.5 leading-none">
                PATCHWORK
                <span className="inline-block w-1 h-3 bg-cyan-400 animate-pulse" />
              </span>
              <span className="text-[9px] sm:text-[10px] tracking-wider uppercase text-cyan-400/80 font-mono mt-0.5">
                CIRCUIT REPAIR GRID
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Live daily indicator badge */}
            <div className="flex items-center gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-cyan-950/70 border border-cyan-500/30 text-[10px] sm:text-[11px] font-mono text-cyan-300">
              <span className="relative flex h-2 w-2">
                <span className="animate-beacon absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-400" />
              </span>
              <span className="tracking-wide">CYCLE #{cycleNumber} // ACTIVE</span>
            </div>
          </div>
        </header>

        {/* 2. MAIN HERO */}
        <section className="w-full text-center flex flex-col items-center">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap justify-center font-mono">
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-800/80 border border-slate-700/60 text-[10px] tracking-wider text-slate-400">
              <span>OPERATOR:</span>
              <span className="text-cyan-300 font-semibold">{username ?? 'UNREGISTERED_TECH'}</span>
            </div>

            {/* Streak Indicator Pill */}
            {stats.currentStreak > 0 && (
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-orange-950/70 border border-orange-500/40 text-[10px] text-orange-300">
                <span>⚡</span>
                <span className="font-bold">{stats.currentStreak} DAY STREAK</span>
              </div>
            )}

            {/* View Stats Button */}
            <button
              type="button"
              onClick={() => setShowStatsModal(true)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-800/50 hover:border-cyan-400/80 text-[10px] text-cyan-300 hover:text-white transition-colors cursor-pointer"
              title="View your personal repair record and telemetry"
            >
              <span>📊 STATS</span>
            </button>
          </div>

          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white text-glow-cyan">
            Reconnect what was lost.
          </h1>
          <p className="mt-1 text-xs text-slate-300 max-w-md leading-relaxed">
            A broken network. One daily challenge. A community restoring the signal.
          </p>
          <p className="mt-0.5 text-[10px] sm:text-[11px] font-mono text-cyan-400/90 tracking-wide">
            Restore the signal. One connection at a time.
          </p>

          {/* Miniature Circuit Board Illustration */}
          <div className="w-full mt-2.5 bg-slate-950/70 rounded-lg border border-cyan-900/40 p-2 relative overflow-hidden shadow-inner">
            <div
              className="absolute inset-0 bg-gradient-to-b from-cyan-500/5 via-transparent to-transparent pointer-events-none"
              aria-hidden="true"
            />
            
            <svg
              className="w-full h-20 sm:h-24 text-slate-600"
              viewBox="0 0 400 100"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-label="Interactive circuit diagram preview"
            >
              {/* Circuit Pattern Defs */}
              <defs>
                <pattern id="circuit-dots" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
                  <circle cx="2" cy="2" r="1" fill="#1e293b" />
                </pattern>
              </defs>
              <rect width="400" height="100" fill="url(#circuit-dots)" opacity="0.6" />

              {/* Passive Background Circuit Traces */}
              <path d="M 40 50 L 90 50 L 110 25 L 150 25" stroke="#1e293b" strokeWidth="2" />
              <path d="M 90 50 L 110 75 L 160 75" stroke="#1e293b" strokeWidth="2" />
              <path d="M 230 25 L 270 25 L 290 50 L 360 50" stroke="#1e293b" strokeWidth="2" />
              <path d="M 235 75 L 280 75 L 300 50" stroke="#1e293b" strokeWidth="2" />

              {/* Active Powered Energy Pathways (Cyan Glow) */}
              <path
                d="M 40 50 L 90 50 L 110 25 L 180 25"
                stroke="#00f0ff"
                strokeWidth="2.5"
                strokeLinecap="round"
                className="animate-signal-pulse"
                opacity="0.9"
              />
              <path
                d="M 40 50 L 90 50 L 110 75 L 180 75"
                stroke="#00f0ff"
                strokeWidth="2"
                strokeLinecap="round"
                className="animate-energy-line"
              />

              {/* Power Core Node (Left) */}
              <g transform="translate(40, 50)">
                <circle r="13" fill="#0c1a2d" stroke="#00f0ff" strokeWidth="2" />
                <circle r="5" fill="#00f0ff" className="glow-cyan-sm" />
                <text x="-16" y="22" fill="#00f0ff" fontSize="8" fontFamily="monospace" fontWeight="bold">PWR-01</text>
              </g>

              {/* Junction Points */}
              <circle cx="90" cy="50" r="3" fill="#00f0ff" />
              <circle cx="110" cy="25" r="2.5" fill="#00f0ff" />
              <circle cx="110" cy="75" r="2.5" fill="#00f0ff" />

              {/* Severed / Broken Gap Indicator */}
              <g transform="translate(200, 50)">
                <rect x="-18" y="-30" width="36" height="60" rx="4" fill="#180e0a" stroke="#ff7300" strokeWidth="1.5" strokeDasharray="3 3" />
                <path d="M -12 -12 L -2 -2" stroke="#ff7300" strokeWidth="2" strokeLinecap="round" />
                <path d="M 12 12 L 2 2" stroke="#ff7300" strokeWidth="2" strokeLinecap="round" />
                <circle cx="0" cy="0" r="3.5" fill="#ff7300" className="glow-orange-sm" />
                <text x="-14" y="38" fill="#ff9933" fontSize="8" fontFamily="monospace" fontWeight="bold">GAP // REPAIR</text>
              </g>

              {/* Receiver Target Nodes (Right) */}
              <g transform="translate(360, 50)">
                <circle r="11" fill="#091420" stroke="#475569" strokeWidth="2" />
                <circle r="4.5" fill="#334155" />
                <text x="-14" y="22" fill="#64748b" fontSize="8" fontFamily="monospace">RX-TERM</text>
              </g>
              <g transform="translate(300, 25)">
                <circle r="5.5" fill="#091420" stroke="#334155" strokeWidth="1.5" />
                <circle cx="0" cy="0" r="2" fill="#475569" />
              </g>
              <g transform="translate(300, 75)">
                <circle r="5.5" fill="#091420" stroke="#334155" strokeWidth="1.5" />
                <circle cx="0" cy="0" r="2" fill="#475569" />
              </g>
            </svg>
          </div>
        </section>

        {/* 3. TODAY'S REPAIR CHALLENGE CARD */}
        <section className="w-full bg-slate-900/80 rounded-xl border border-cyan-800/40 p-3 sm:p-3.5 backdrop-blur-sm relative overflow-hidden">
          {/* Subtle Corner Accents */}
          <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-cyan-400/40 rounded-tr-xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-cyan-400/20 rounded-bl-xl pointer-events-none" />

          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono font-bold tracking-wider text-cyan-400 bg-cyan-950/80 px-2 py-0.5 rounded border border-cyan-600/30">
                TODAY'S REPAIR
              </span>
              <span className="text-[10px] font-mono text-slate-400">{dailyPuzzle.sector}</span>
            </div>
            <div className="text-[10px] font-mono text-orange-400 bg-orange-950/60 px-2 py-0.5 rounded border border-orange-500/30 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-orange-400 inline-block animate-ping" />
              STATUS: SIGNAL UNSTABLE
            </div>
          </div>

          {/* Challenge Layout Preview & Specs */}
          <div className="flex flex-col sm:flex-row items-center gap-3 bg-slate-950/60 p-2.5 rounded-lg border border-slate-800">
            {/* Miniature Tile Grid Simulation */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-900 rounded border border-cyan-950 shrink-0" aria-hidden="true">
              {/* Tile 1: Connected Power */}
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded bg-cyan-950/90 border border-cyan-500/50 flex items-center justify-center">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 glow-cyan-sm" />
              </div>
              {/* Tile 2: Connected Horizontal Line */}
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded bg-cyan-950/60 border border-cyan-500/30 flex items-center justify-center">
                <span className="w-full h-1 bg-cyan-400/80" />
              </div>
              {/* Tile 3: Corner Conduit */}
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded bg-slate-800/80 border border-slate-700 flex items-center justify-center">
                <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-cyan-400/60" />
              </div>
              {/* Tile 4: Disconnected / Rotated Tile (Awaiting user fix) */}
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded bg-orange-950/40 border border-orange-500/50 flex items-center justify-center relative">
                <span className="w-1 h-full bg-orange-400/90" />
                <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-orange-400" />
              </div>
              {/* Tile 5: Empty node */}
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded bg-slate-950/80 border border-slate-800 flex items-center justify-center">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-700" />
              </div>
              {/* Tile 6: Receiver Target */}
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded bg-slate-900 border border-cyan-800/60 flex items-center justify-center">
                <span className="w-2.5 h-2.5 rounded-xs border border-cyan-400 bg-cyan-950/50" />
              </div>
            </div>

            {/* Objective & Energy Telemetry */}
            <div className="flex flex-col justify-center gap-1.5 text-left w-full">
              <div className="text-xs font-medium text-slate-200">
                <span className="text-cyan-400 font-mono text-[11px] block sm:inline mr-1">OBJECTIVE:</span>
                Connect the power source to all receivers.
              </div>

              {/* Energy & Move budget preview */}
              <div className="flex items-center justify-between pt-1 border-t border-slate-800/80 text-[10px] font-mono">
                <span className="text-slate-400">ENERGY BUDGET:</span>
                <div className="flex items-center gap-1">
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                      <span key={i} className="w-1.5 h-2.5 rounded-xs bg-cyan-400" />
                    ))}
                    {[7, 8].map((i) => (
                      <span key={i} className="w-1.5 h-2.5 rounded-xs bg-slate-700" />
                    ))}
                  </div>
                  <span className="text-cyan-300 ml-1">{dailyPuzzle.moveLimit} PULSES</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. COMMUNITY RESTORATION SECTION */}
        <section className="w-full flex flex-col gap-2">
          {status && !loading && !error && (
            <MilestoneCelebration
              milestone={calculateMilestone(status.totalRepairs, status.goal)}
              dateKey={dateKey}
              uniqueContributors={status.uniqueContributors}
            />
          )}

          <CommunityRestorationMeter
            totalRepairs={status?.totalRepairs}
            goal={status?.goal}
            uniqueContributors={status?.uniqueContributors}
            loading={loading}
            error={error}
            onRetry={refresh}
          />
        </section>

        {/* 5. PRIMARY CALL TO ACTION BUTTON */}
        <div className="w-full pt-1 flex flex-col items-center gap-1.5">
          <button
            type="button"
            className="group relative w-full sm:w-auto min-w-[280px] h-12 sm:h-13 px-8 rounded-lg bg-gradient-to-r from-cyan-500 via-teal-400 to-cyan-400 hover:from-cyan-400 hover:via-teal-300 hover:to-cyan-300 active:scale-[0.98] text-slate-950 font-mono font-bold text-base tracking-wider uppercase shadow-[0_0_20px_rgba(0,240,255,0.35)] hover:shadow-[0_0_30px_rgba(0,240,255,0.6)] cursor-pointer transition-all duration-200 flex items-center justify-center gap-3 border border-cyan-200"
            onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
            aria-label="Enter the grid to start today's puzzle"
          >
            <span className="flex items-center gap-2">
              <svg
                className="w-5 h-5 text-slate-950 group-hover:translate-x-0.5 transition-transform"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M5 3l14 9-14 9V3z" />
              </svg>
              <span>ENTER THE GRID</span>
            </span>

            {/* Subtle high-tech side badge */}
            <span className="hidden sm:inline-block text-[10px] bg-slate-950/20 px-1.5 py-0.5 rounded font-bold border border-slate-950/30">
              EXPAND
            </span>
          </button>

          <span className="text-[10px] font-mono text-slate-400 tracking-wider">
            PRESS TO INITIALIZE EXPANDED GAMEPLAY
          </span>
        </div>

        {/* 6. MINIMAL FOOTER */}
        <footer className="w-full pt-2 border-t border-slate-800/60 flex items-center justify-between text-[11px] font-mono text-slate-400">
          <span>A daily community puzzle</span>
          <span className="text-slate-400 font-mono">PATCHWORK // v0.1.0-alpha</span>
        </footer>

      </div>

      {/* Operator Personal Statistics Modal */}
      {showStatsModal && (
        <PersonalStatsModal
          stats={stats}
          username={username}
          onClose={() => setShowStatsModal(false)}
        />
      )}
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <Splash />
    </ErrorBoundary>
  </StrictMode>
);

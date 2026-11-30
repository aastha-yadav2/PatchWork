export const DEFAULT_COMMUNITY_GOAL = 100;

export type CommunityMilestone =
  | 'SIGNAL_OFFLINE'
  | 'SIGNAL_STABILIZING'
  | 'SIGNAL_RECONNECTED'
  | 'NETWORK_RECOVERING'
  | 'SECTOR_RESTORED';

export interface MilestoneInfo {
  milestone: CommunityMilestone;
  tier: number;
  label: string;
  percent: number;
  remaining: number;
  isRestored: boolean;
}

export interface CuratedPuzzleMeta {
  id: string;
  sector: string;
  difficulty: 'EASY' | 'NORMAL' | 'HARD';
  moveLimit: number;
  receiverCount: number;
}

export const CURATED_PUZZLE_METADATA: readonly CuratedPuzzleMeta[] = [
  { id: 'sector-084', sector: 'SECTOR // 084', difficulty: 'NORMAL', moveLimit: 24, receiverCount: 3 },
  { id: 'sector-012', sector: 'SECTOR // 012', difficulty: 'EASY', moveLimit: 16, receiverCount: 2 },
  { id: 'sector-067', sector: 'SECTOR // 067', difficulty: 'EASY', moveLimit: 18, receiverCount: 3 },
  { id: 'sector-145', sector: 'SECTOR // 145', difficulty: 'NORMAL', moveLimit: 24, receiverCount: 3 },
  { id: 'sector-219', sector: 'SECTOR // 219', difficulty: 'HARD', moveLimit: 28, receiverCount: 3 },
] as const;

export const ANCHOR_EPOCH_UTC_MS = Date.UTC(2026, 0, 1);
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Calculates the sequential day cycle number since the anchor epoch (1-indexed).
 */
export function getCycleNumber(date: Date = new Date()): number {
  const currentUtcDay = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  );
  const diffDays = Math.floor((currentUtcDay - ANCHOR_EPOCH_UTC_MS) / MS_PER_DAY);
  return Math.max(1, diffDays + 1);
}

/**
 * Deterministically maps a date to an index within the curated puzzle pool.
 */
export function getDailyPuzzleIndex(
  date: Date = new Date(),
  poolLength: number = CURATED_PUZZLE_METADATA.length
): number {
  if (poolLength <= 0) return 0;
  const cycle = getCycleNumber(date);
  return ((cycle - 1) % poolLength + poolLength) % poolLength;
}

/**
 * Retrieves the expected official puzzle metadata for the given date.
 */
export function getExpectedPuzzleForDate(
  date: Date = new Date(),
  pool: readonly CuratedPuzzleMeta[] = CURATED_PUZZLE_METADATA
): CuratedPuzzleMeta {
  const index = getDailyPuzzleIndex(date, pool.length);
  const puzzle = pool[index];
  if (!puzzle) {
    throw new Error(`No puzzle available for index ${index}`);
  }
  return puzzle;
}

/**
 * Generates the standardized UTC date key string: YYYY-MM-DD.
 * Shared between client and server for consistent global daily campaign boundaries.
 */
export function getUtcDateKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Calculates milestone tier and visual progress constraints.
 * Ensures visual progress cannot exceed 100%.
 */
export function calculateMilestone(
  repairs: number,
  goal: number = DEFAULT_COMMUNITY_GOAL
): MilestoneInfo {
  const safeGoal = Math.max(1, goal);
  const safeRepairs = Math.max(0, repairs);
  const rawPercent = (safeRepairs / safeGoal) * 100;
  const percent = Math.min(100, Math.floor(rawPercent));
  const remaining = Math.max(0, safeGoal - safeRepairs);
  const isRestored = safeRepairs >= safeGoal;

  let milestone: CommunityMilestone = 'SIGNAL_OFFLINE';
  let tier = 0;
  let label = 'Signal Offline';

  if (percent >= 100) {
    milestone = 'SECTOR_RESTORED';
    tier = 4;
    label = 'Sector Restored';
  } else if (percent >= 75) {
    milestone = 'NETWORK_RECOVERING';
    tier = 3;
    label = 'Network Recovering';
  } else if (percent >= 50) {
    milestone = 'SIGNAL_RECONNECTED';
    tier = 2;
    label = 'Signal Reconnected';
  } else if (percent >= 25) {
    milestone = 'SIGNAL_STABILIZING';
    tier = 1;
    label = 'Signal Stabilizing';
  }

  return {
    milestone,
    tier,
    label,
    percent,
    remaining,
    isRestored,
  };
}

export interface CommunityStatusResponse {
  type: 'community_status';
  dateKey: string;
  puzzleId: string;
  totalRepairs: number;
  goal: number;
  uniqueContributors: number;
  milestone: CommunityMilestone;
  milestoneLabel: string;
  isGoalReached: boolean;
  userContributed: boolean;
  username: string | null;
}

export interface CommunityContributeRequest {
  dateKey: string;
  puzzleId: string;
  clientToken?: string;
  movesUsed: number;
}

export interface CommunityContributeResponse {
  type: 'community_contribute';
  status: 'success' | 'already_contributed' | 'date_mismatch' | 'invalid_request';
  contributed: boolean;
  duplicate: boolean;
  message: string;
  totalRepairs: number;
  goal: number;
  uniqueContributors: number;
  milestone: CommunityMilestone;
  milestoneLabel: string;
  isGoalReached: boolean;
}

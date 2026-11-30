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

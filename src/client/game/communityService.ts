import { useCallback, useEffect, useState } from 'react';
import type {
  CommunityContributeRequest,
  CommunityContributeResponse,
  CommunityStatusResponse,
} from '../../shared/community';
import { getUtcDateKey } from '../../shared/community';

const CLIENT_TOKEN_KEY = 'patchwork_client_token_v1';

/**
 * Returns a stable anonymous device/client token stored in localStorage for duplicate detection fallback.
 */
export function getClientToken(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      let token = window.localStorage.getItem(CLIENT_TOKEN_KEY);
      if (!token) {
        token = `anon_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        window.localStorage.setItem(CLIENT_TOKEN_KEY, token);
      }
      return token;
    }
  } catch {
    // Ignore storage issues
  }
  return 'anon_ephemeral_token';
}

/**
 * Service function to fetch live community restoration status for a specific daily campaign.
 */
export async function fetchCommunityStatus(
  dateKey: string = getUtcDateKey()
): Promise<CommunityStatusResponse> {
  const url = `/api/community/status?dateKey=${encodeURIComponent(dateKey)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP error ${res.status} fetching community status`);
  }
  const data = (await res.json()) as CommunityStatusResponse;
  return data;
}

/**
 * Service function to submit a verified daily victory contribution.
 */
export async function submitCommunityContribution(
  params: Omit<CommunityContributeRequest, 'clientToken'>
): Promise<CommunityContributeResponse> {
  const clientToken = getClientToken();
  const payload: CommunityContributeRequest = {
    ...params,
    clientToken,
  };

  const res = await fetch('/api/community/contribute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await res.json()) as CommunityContributeResponse;
  return data;
}

export interface UseCommunityRestorationResult {
  status: CommunityStatusResponse | null;
  loading: boolean;
  error: string | null;
  contributionResult: CommunityContributeResponse | null;
  isSubmitting: boolean;
  submitContribution: (movesUsed: number, puzzleId: string) => Promise<CommunityContributeResponse | null>;
  refresh: () => Promise<void>;
}

/**
 * React hook to manage live community restoration state, background refresh, and contribution submission.
 */
export function useCommunityRestoration(
  dateKey: string = getUtcDateKey()
): UseCommunityRestorationResult {
  const [status, setStatus] = useState<CommunityStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [contributionResult, setContributionResult] = useState<CommunityContributeResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchCommunityStatus(dateKey);
      setStatus(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Telemetry offline');
    } finally {
      setLoading(false);
    }
  }, [dateKey]);

  useEffect(() => {
    let active = true;
    fetchCommunityStatus(dateKey)
      .then((data) => {
        if (!active) return;
        setStatus(data);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Telemetry offline');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dateKey]);

  const submitContribution = useCallback(
    async (movesUsed: number, puzzleId: string): Promise<CommunityContributeResponse | null> => {
      // Guard against multiple concurrent in-flight submissions
      if (isSubmitting) return null;

      try {
        setIsSubmitting(true);
        const result = await submitCommunityContribution({
          dateKey,
          puzzleId,
          movesUsed,
        });

        setContributionResult(result);

        // Update local status with returned live total
        if (result.totalRepairs !== undefined) {
          setStatus((prev) =>
            prev
              ? {
                  ...prev,
                  totalRepairs: result.totalRepairs,
                  uniqueContributors: result.uniqueContributors,
                  milestone: result.milestone,
                  milestoneLabel: result.milestoneLabel,
                  isGoalReached: result.isGoalReached,
                  userContributed: true,
                }
              : null
          );
        }

        return result;
      } catch (err) {
        console.error('Failed to submit community contribution:', err);
        return null;
      } finally {
        setIsSubmitting(false);
      }
    },
    [dateKey, isSubmitting]
  );

  return {
    status,
    loading,
    error,
    contributionResult,
    isSubmitting,
    submitContribution,
    refresh,
  };
}

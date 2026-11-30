import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type {
  CommunityContributeRequest,
  CommunityContributeResponse,
  CommunityStatusResponse,
  DecrementResponse,
  IncrementResponse,
  InitResponse,
} from '../../shared/api';
import {
  calculateMilestone,
  DEFAULT_COMMUNITY_GOAL,
  getUtcDateKey,
} from '../../shared/community';

type ErrorResponse = {
  status: 'error';
  message: string;
};

export const api = new Hono();

// ==========================================
// EXISTING TEMPLATE ROUTES (COUNTER)
// ==========================================

api.get('/init', async (c) => {
  const { postId } = context;

  if (!postId) {
    console.error('API Init Error: postId not found in devvit context');
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required but missing from context',
      },
      400
    );
  }

  try {
    const [count, username] = await Promise.all([
      redis.get('count'),
      reddit.getCurrentUsername(),
    ]);

    return c.json<InitResponse>({
      type: 'init',
      postId: postId,
      count: count ? parseInt(count) : 0,
      username: username ?? 'anonymous',
    });
  } catch (error) {
    console.error(`API Init Error for post ${postId}:`, error);
    let errorMessage = 'Unknown error during initialization';
    if (error instanceof Error) {
      errorMessage = `Initialization failed: ${error.message}`;
    }
    return c.json<ErrorResponse>(
      { status: 'error', message: errorMessage },
      400
    );
  }
});

api.post('/increment', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required',
      },
      400
    );
  }

  const count = await redis.incrBy('count', 1);
  return c.json<IncrementResponse>({
    count,
    postId,
    type: 'increment',
  });
});

api.post('/decrement', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required',
      },
      400
    );
  }

  const count = await redis.incrBy('count', -1);
  return c.json<DecrementResponse>({
    count,
    postId,
    type: 'decrement',
  });
});

// ==========================================
// PHASE 4: COMMUNITY RESTORATION ROUTES
// ==========================================

api.get('/community/status', async (c) => {
  try {
    const activeDateKey = getUtcDateKey();
    const requestedDateKey = c.req.query('dateKey') || activeDateKey;

    const repairsKey = `patchwork:campaign:${requestedDateKey}:repairs`;
    const contributorsKey = `patchwork:campaign:${requestedDateKey}:contributors`;

    const [repairsRaw, contributorsCount, username] = await Promise.all([
      redis.get(repairsKey),
      redis.hLen(contributorsKey),
      reddit.getCurrentUsername().catch(() => null),
    ]);

    const totalRepairs = repairsRaw ? parseInt(repairsRaw, 10) : 0;
    const milestoneInfo = calculateMilestone(totalRepairs, DEFAULT_COMMUNITY_GOAL);

    let userContributed = false;
    if (username) {
      const userRecord = await redis.hGet(contributorsKey, `user:${username}`);
      userContributed = Boolean(userRecord);
    }

    const response: CommunityStatusResponse = {
      type: 'community_status',
      dateKey: requestedDateKey,
      puzzleId: `daily-${requestedDateKey}`,
      totalRepairs,
      goal: DEFAULT_COMMUNITY_GOAL,
      uniqueContributors: contributorsCount,
      milestone: milestoneInfo.milestone,
      milestoneLabel: milestoneInfo.label,
      isGoalReached: milestoneInfo.isRestored,
      userContributed,
      username: username ?? null,
    };

    return c.json(response);
  } catch (error) {
    console.error('API /community/status Error:', error);
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: error instanceof Error ? error.message : 'Failed to retrieve community status',
      },
      500
    );
  }
});

api.post('/community/contribute', async (c) => {
  try {
    const body = await c.req.json<CommunityContributeRequest>().catch(() => null);

    if (!body || !body.dateKey) {
      return c.json<ErrorResponse>(
        {
          status: 'error',
          message: 'Invalid payload: dateKey is required',
        },
        400
      );
    }

    const activeDateKey = getUtcDateKey();

    // Guard: Prevent contributions to obsolete or future campaigns
    if (body.dateKey !== activeDateKey) {
      const pastRepairs = await redis.get(`patchwork:campaign:${body.dateKey}:repairs`);
      const pastTotal = pastRepairs ? parseInt(pastRepairs, 10) : 0;
      const pastMilestone = calculateMilestone(pastTotal, DEFAULT_COMMUNITY_GOAL);

      const mismatchResponse: CommunityContributeResponse = {
        type: 'community_contribute',
        status: 'date_mismatch',
        contributed: false,
        duplicate: false,
        message: 'Campaign for this date has concluded or is not active',
        totalRepairs: pastTotal,
        goal: DEFAULT_COMMUNITY_GOAL,
        uniqueContributors: await redis.hLen(`patchwork:campaign:${body.dateKey}:contributors`),
        milestone: pastMilestone.milestone,
        milestoneLabel: pastMilestone.label,
        isGoalReached: pastMilestone.isRestored,
      };

      return c.json(mismatchResponse, 400);
    }

    const username = await reddit.getCurrentUsername().catch(() => null);
    const contributorId = username
      ? `user:${username}`
      : body.clientToken
        ? `anon:${body.clientToken}`
        : null;

    if (!contributorId) {
      return c.json<ErrorResponse>(
        {
          status: 'error',
          message: 'Unable to identify contributor session',
        },
        400
      );
    }

    const contributorsKey = `patchwork:campaign:${activeDateKey}:contributors`;
    const repairsKey = `patchwork:campaign:${activeDateKey}:repairs`;

    // Atomic duplicate check: hSetNX only succeeds if field does not yet exist
    const isFirstContribution = await redis.hSetNX(
      contributorsKey,
      contributorId,
      new Date().toISOString()
    );

    if (isFirstContribution === 1) {
      // First genuine completion for this user today: increment community total
      const newTotal = await redis.incrBy(repairsKey, 1);
      const uniqueCount = await redis.hLen(contributorsKey);
      const milestoneInfo = calculateMilestone(newTotal, DEFAULT_COMMUNITY_GOAL);

      const successResponse: CommunityContributeResponse = {
        type: 'community_contribute',
        status: 'success',
        contributed: true,
        duplicate: false,
        message: 'Repair verified! Community grid restored +1',
        totalRepairs: newTotal,
        goal: DEFAULT_COMMUNITY_GOAL,
        uniqueContributors: uniqueCount,
        milestone: milestoneInfo.milestone,
        milestoneLabel: milestoneInfo.label,
        isGoalReached: milestoneInfo.isRestored,
      };

      return c.json(successResponse);
    } else {
      // Already contributed today: return duplicate response without incrementing counter
      const currentRepairsRaw = await redis.get(repairsKey);
      const currentTotal = currentRepairsRaw ? parseInt(currentRepairsRaw, 10) : 0;
      const uniqueCount = await redis.hLen(contributorsKey);
      const milestoneInfo = calculateMilestone(currentTotal, DEFAULT_COMMUNITY_GOAL);

      const duplicateResponse: CommunityContributeResponse = {
        type: 'community_contribute',
        status: 'already_contributed',
        contributed: false,
        duplicate: true,
        message: 'You have already contributed to today’s sector restoration.',
        totalRepairs: currentTotal,
        goal: DEFAULT_COMMUNITY_GOAL,
        uniqueContributors: uniqueCount,
        milestone: milestoneInfo.milestone,
        milestoneLabel: milestoneInfo.label,
        isGoalReached: milestoneInfo.isRestored,
      };

      return c.json(duplicateResponse);
    }
  } catch (error) {
    console.error('API /community/contribute Error:', error);
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: error instanceof Error ? error.message : 'Failed to record community contribution',
      },
      500
    );
  }
});

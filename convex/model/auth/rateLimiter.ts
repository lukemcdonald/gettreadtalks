import { v } from 'convex/values';

import { mutation } from '../../_generated/server';
import { throwConvexError } from '../../lib/errors';
import { isMcpLimiterAuthorized } from '../../lib/mcpToken';
import { rateLimiter } from '../../lib/rateLimiter';

export const checkMcp = mutation({
  args: {
    key: v.string(),
    token: v.string(),
  },
  handler: async (ctx, { key, token }) => {
    const isAuthorized = await isMcpLimiterAuthorized(
      token,
      process.env.MCP_LIMITER_SECRET
    );

    // Throwing lets the site report it; a refusal would read as an ordinary rate limit.
    if (!isAuthorized) {
      throwConvexError(401, 'The MCP limiter token was refused.');
    }

    const { ok, retryAfter } = await rateLimiter.limit(ctx, 'mcp', { key });

    return {
      ok,
      retryAfter: retryAfter ?? null,
    };
  },
  returns: v.object({
    ok: v.boolean(),
    retryAfter: v.union(v.number(), v.null()),
  }),
});

import { v } from 'convex/values';

import { mutation } from '../../_generated/server';
import { authorizeMcpLimiter } from '../../lib/mcpToken';
import { rateLimiter } from '../../lib/rateLimiter';

export const checkMcp = mutation({
  args: {
    key: v.string(),
    token: v.string(),
  },
  handler: async (ctx, { key, token }) => {
    const unauthorized = await authorizeMcpLimiter(
      token,
      process.env.MCP_LIMITER_SECRET
    );

    if (unauthorized) {
      console.error(
        'MCP rate limit refused: MCP_LIMITER_SECRET is missing or differs from the site.'
      );
      return unauthorized;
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

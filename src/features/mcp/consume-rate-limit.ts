import { fetchMutation } from 'convex/nextjs';

import { api } from '@/convex/_generated/api';
import { mcpLimiterToken } from '@/convex/lib/mcpToken';

import {
  buildMcpRateLimitKey,
  getMcpLimiterUnavailableResult,
} from './rate-limit';

export async function consumeMcpRateLimit(request: Request) {
  const secret = process.env.MCP_LIMITER_SECRET;
  const token = await mcpLimiterToken(secret);

  if (!(secret && token)) {
    return getMcpLimiterUnavailableResult();
  }

  return await fetchMutation(api.model.auth.rateLimiter.checkMcp, {
    key: buildMcpRateLimitKey(request, secret),
    token,
  });
}

import { fetchMutation } from 'convex/nextjs';

import { api } from '@/convex/_generated/api';

import {
  buildMcpRateLimitKey,
  getMcpLimiterUnavailableResult,
  mcpLimiterToken,
} from './rate-limit';

export async function consumeMcpRateLimit(request: Request) {
  const secret = process.env.MCP_LIMITER_SECRET;
  const token = await mcpLimiterToken(secret);

  if (!token) {
    return getMcpLimiterUnavailableResult();
  }

  try {
    return await fetchMutation(api.model.auth.rateLimiter.checkMcp, {
      key: buildMcpRateLimitKey(request, secret),
      token,
    });
  } catch {
    return getMcpLimiterUnavailableResult();
  }
}

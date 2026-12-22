import { MINUTE, RateLimiter } from '@convex-dev/rate-limiter';

import { components } from '../_generated/api';

export const rateLimiter = new RateLimiter(components.rateLimiter, {
  mcp: { capacity: 30, kind: 'token bucket', period: MINUTE, rate: 60 },
});

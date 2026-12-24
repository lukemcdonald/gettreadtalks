import { handleSignInRequest } from './account';
import { consumeMcpRateLimit } from './consume-rate-limit';
import { createMcpRateLimitedHandler } from './rate-limit';

/** Shared by every sign-in route, so none can skip the rate limit. */
export const handleMcpSignIn = createMcpRateLimitedHandler(
  handleSignInRequest,
  consumeMcpRateLimit
);

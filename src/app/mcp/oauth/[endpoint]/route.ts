import { handleSignInRequest } from '@/features/mcp/account';
import { consumeMcpRateLimit } from '@/features/mcp/consume-rate-limit';
import {
  createMcpRateLimitedHandler,
  withMcpCors,
} from '@/features/mcp/rate-limit';

const handleRequest = createMcpRateLimitedHandler(
  handleSignInRequest,
  consumeMcpRateLimit
);

export function OPTIONS() {
  return withMcpCors(new Response(null, { status: 204 }));
}

export { handleRequest as GET, handleRequest as POST };

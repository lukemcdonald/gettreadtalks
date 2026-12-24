import { createHash } from 'node:crypto';

import { getClientIp } from '@/convex/lib/clientIp';

export { mcpLimiterToken } from '@/convex/lib/mcpToken';

interface McpRateLimitResult {
  ok: boolean;
  retryAfter: number | null;
}

type ConsumeMcpRateLimit = (request: Request) => Promise<McpRateLimitResult>;

const MCP_CORS_HEADERS = {
  'Access-Control-Allow-Headers':
    'Accept, Authorization, Content-Type, Last-Event-ID, Mcp-Method, Mcp-Name, MCP-Protocol-Version, MCP-Session-Id',
  'Access-Control-Allow-Methods': 'DELETE, GET, OPTIONS, POST',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Expose-Headers': 'MCP-Session-Id, WWW-Authenticate',
  'Access-Control-Max-Age': '86400',
};

function sha256Hex(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

export function buildMcpRateLimitKey(request: Request, secret?: string) {
  const ip = getClientIp(request);

  if (!secret) {
    return ip;
  }

  return sha256Hex(`mcp:${secret}:${ip}`);
}

function withMcpCors(response: Response) {
  const headers = new Headers(response.headers);

  for (const [key, value] of Object.entries(MCP_CORS_HEADERS)) {
    headers.set(key, value);
  }

  return new Response(response.body, {
    headers,
    status: response.status,
    statusText: response.statusText,
  });
}

export function handleMcpPreflight() {
  return withMcpCors(new Response(null, { status: 204 }));
}

export function getMcpLimiterUnavailableResult(): McpRateLimitResult {
  if (process.env.NODE_ENV === 'production') {
    return { ok: false, retryAfter: 60_000 };
  }

  return { ok: true, retryAfter: null };
}

export function createMcpRateLimitedHandler(
  handler: (request: Request) => Promise<Response>,
  consume: ConsumeMcpRateLimit
) {
  return async (request: Request) => {
    let limit: McpRateLimitResult;

    try {
      limit = await consume(request);
    } catch {
      limit = getMcpLimiterUnavailableResult();
    }

    if (!limit.ok) {
      const retryAfterSeconds = Math.ceil((limit.retryAfter ?? 60_000) / 1000);

      return withMcpCors(
        Response.json(
          { error: 'Rate limit exceeded' },
          {
            headers: {
              'Retry-After': String(retryAfterSeconds),
            },
            status: 429,
          }
        )
      );
    }

    try {
      return withMcpCors(await handler(request));
    } catch {
      return withMcpCors(
        Response.json({ error: 'Internal Server Error' }, { status: 500 })
      );
    }
  };
}

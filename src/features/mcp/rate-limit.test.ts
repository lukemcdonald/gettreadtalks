import { captureException } from '@/services/errors/client';

import { consumeMcpRateLimit } from './consume-rate-limit';
import {
  buildMcpRateLimitKey,
  createMcpRateLimitedHandler,
} from './rate-limit';

vi.mock('@/services/errors/client', { spy: true });

function mcpRequest(headers: Record<string, string>) {
  return new Request('https://www.gettreadtalks.com/mcp', {
    headers,
    method: 'POST',
  });
}

describe('buildMcpRateLimitKey', () => {
  const buildKey = (headers: Record<string, string>) =>
    buildMcpRateLimitKey(mcpRequest(headers), 'server-secret');

  it.each<{ headers: Record<string, string>; trustedIp: string }>([
    {
      headers: { 'cf-connecting-ip': '1.1.1.1', 'x-real-ip': '9.9.9.9' },
      trustedIp: '9.9.9.9',
    },
    {
      headers: { 'x-forwarded-for': '8.8.8.8', 'x-real-ip': '9.9.9.9' },
      trustedIp: '9.9.9.9',
    },
    {
      headers: {
        'cf-connecting-ip': '1.1.1.1',
        'x-forwarded-for': '8.8.8.8, 10.0.0.1',
      },
      trustedIp: '8.8.8.8',
    },
  ])('hashes $trustedIp from $headers', ({ headers, trustedIp }) => {
    const key = buildKey(headers);

    expect(key).toBe(buildKey({ 'x-real-ip': trustedIp }));
    expect(key).not.toContain(trustedIp);
  });
});

describe('consumeMcpRateLimit', () => {
  it('denies in production when the secret is missing', async () => {
    vi.stubEnv('MCP_LIMITER_SECRET', undefined);
    vi.stubEnv('NODE_ENV', 'production');

    await expect(consumeMcpRateLimit(mcpRequest({}))).resolves.toMatchObject({
      ok: false,
    });
    expect(captureException).toHaveBeenCalledOnce();
  });
});

describe('createMcpRateLimitedHandler', () => {
  const passthrough = createMcpRateLimitedHandler(
    (request) => {
      if (request.headers.get('x-test-handler') === 'throw') {
        return Promise.reject(new Error('handler unavailable'));
      }

      return Promise.resolve(Response.json({ ok: true }));
    },
    (request) => {
      const header = request.headers.get('x-test-limit');

      if (header === 'throw') {
        return Promise.reject(new Error('limiter unavailable'));
      }

      if (header === 'deny') {
        return Promise.resolve({ ok: false, retryAfter: 15_000 });
      }

      return Promise.resolve({ ok: true, retryAfter: null });
    }
  );

  it('allows a request when the limiter grants a token', async () => {
    const response = await passthrough(mcpRequest({}));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ ok: true });
  });

  it('returns 429 with retry-after when the limiter denies', async () => {
    const response = await passthrough(mcpRequest({ 'x-test-limit': 'deny' }));
    const body = await response.json();

    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('15');
    expect(body).toEqual({ error: 'Rate limit exceeded' });
  });

  it('fails open when the limiter throws outside production', async () => {
    const response = await passthrough(mcpRequest({ 'x-test-limit': 'throw' }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ ok: true });
  });

  it('fails closed when the limiter throws in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const response = await passthrough(mcpRequest({ 'x-test-limit': 'throw' }));
    const body = await response.json();

    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('60');
    expect(body).toEqual({ error: 'Rate limit exceeded' });
    expect(captureException).toHaveBeenCalledExactlyOnceWith(
      new Error('limiter unavailable')
    );
  });

  it('reports a handler failure and returns a cors-wrapped 500', async () => {
    const response = await passthrough(
      mcpRequest({ 'x-test-handler': 'throw' })
    );
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(body).toEqual({ error: 'Internal Server Error' });
    expect(captureException).toHaveBeenCalledExactlyOnceWith(
      new Error('handler unavailable')
    );
  });
});

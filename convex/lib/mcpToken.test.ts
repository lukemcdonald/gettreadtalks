import { describe, expect, it } from 'vitest';

import { authorizeMcpLimiter, mcpLimiterToken } from './mcpToken';

describe('authorizeMcpLimiter', () => {
  it('rejects an invalid token', async () => {
    expect(await authorizeMcpLimiter('nope', 'server-secret')).toEqual({
      ok: false,
      retryAfter: 60_000,
    });
  });

  it('rejects a token of the right length from another secret', async () => {
    const token = await mcpLimiterToken('other-secret');

    expect(await authorizeMcpLimiter(token ?? '', 'server-secret')).toEqual({
      ok: false,
      retryAfter: 60_000,
    });
  });

  it('rejects when the secret is missing', async () => {
    expect(await authorizeMcpLimiter('any-token')).toEqual({
      ok: false,
      retryAfter: 60_000,
    });
  });

  it('allows a token derived from the secret', async () => {
    const secret = 'server-secret';
    const token = await mcpLimiterToken(secret);

    if (!token) {
      throw new Error('expected limiter token');
    }

    expect(await authorizeMcpLimiter(token, secret)).toBeUndefined();
  });
});

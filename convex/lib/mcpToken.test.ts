import { isMcpLimiterAuthorized, mcpLimiterToken } from './mcpToken';

describe('isMcpLimiterAuthorized', () => {
  it('rejects an invalid token', async () => {
    expect(await isMcpLimiterAuthorized('nope', 'server-secret')).toBe(false);
  });

  it('rejects a token of the right length from another secret', async () => {
    const token = await mcpLimiterToken('other-secret');

    expect(await isMcpLimiterAuthorized(token ?? '', 'server-secret')).toBe(
      false
    );
  });

  it('rejects when the secret is missing', async () => {
    expect(await isMcpLimiterAuthorized('any-token')).toBe(false);
  });

  it('allows a token derived from the secret', async () => {
    const secret = 'server-secret';
    const token = await mcpLimiterToken(secret);

    if (!token) {
      throw new Error('expected limiter token');
    }

    expect(await isMcpLimiterAuthorized(token, secret)).toBe(true);
  });
});

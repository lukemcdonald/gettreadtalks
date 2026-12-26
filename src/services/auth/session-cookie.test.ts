import { describe, expect, it } from 'vitest';

import { hasSessionCookieHeader } from './session-cookie';

describe('hasSessionCookieHeader', () => {
  it('is false when there is no cookie header', () => {
    expect(hasSessionCookieHeader(undefined)).toBe(false);
    expect(hasSessionCookieHeader(null)).toBe(false);
    expect(hasSessionCookieHeader('')).toBe(false);
  });

  it('is false when only unrelated cookies are present', () => {
    expect(hasSessionCookieHeader('theme=dark; sidebar=open')).toBe(false);
    expect(hasSessionCookieHeader('my__convexAuthJWT=nope')).toBe(false);
  });

  it('is true when the access token cookie is present', () => {
    expect(hasSessionCookieHeader('theme=dark; __convexAuthJWT=token')).toBe(
      true
    );
  });

  it('is true when only the refresh token cookie is present', () => {
    expect(hasSessionCookieHeader('__convexAuthRefreshToken=refresh')).toBe(
      true
    );
  });
});

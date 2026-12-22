export const AUTH_JWT_COOKIE = '__convexAuthJWT';

const AUTH_COOKIE_NAMES = new Set([
  AUTH_JWT_COOKIE,
  '__convexAuthRefreshToken',
]);

/**
 * Whether a cookie header carries a Convex Auth cookie. A cheap gate before
 * any token work, so signed-out visitors never reach Convex.
 */
export function hasSessionCookieHeader(
  cookieHeader: string | null | undefined
) {
  if (!cookieHeader) {
    return false;
  }

  return cookieHeader
    .split(';')
    .some((pair) => AUTH_COOKIE_NAMES.has(pair.split('=')[0]?.trim() ?? ''));
}

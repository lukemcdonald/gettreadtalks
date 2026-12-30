import type { User } from './types';

const REFUSED_TOKEN_CODE =
  /"code":\s*"(?:InvalidAuthHeader|NoAuthProvider|OIDC\w*|Unauthenticated)"/u;

/** True when Convex refused the token itself, which its client throws as plain text. */
export function isRefusedTokenError(error: unknown) {
  return error instanceof Error && REFUSED_TOKEN_CODE.test(error.message);
}

export function isAdmin(user: User | null | undefined): boolean {
  return user?.role === 'admin';
}

import 'server-only';
import { setupConvexAuthServer } from '@convex-dev/auth/ssr';
import { setupConvexAuthNextjs } from '@convex-dev/auth/ssr/nextjs';

import { api } from '@/convex/_generated/api';

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

if (!convexUrl) {
  throw new Error(
    'Missing required environment variable NEXT_PUBLIC_CONVEX_URL'
  );
}

export const { convexAuthNextjsAccessToken, convexAuthNextjsProxy } =
  setupConvexAuthNextjs({
    convexUrl,
    isAuthenticated: api.auth.isAuthenticated,
    refreshSession: api.auth.refreshSession,
  });

export const convexAuthServer = setupConvexAuthServer({
  convexUrl,
  cookieOptions: { secure: process.env.NODE_ENV === 'production' },
  refreshSession: api.auth.refreshSession,
  signIn: [
    api.auth.completePasswordRecovery,
    api.auth.completeSignUpWithEmailPassword,
    api.auth.signInWithEmailPassword,
  ],
  signOut: api.auth.signOut,
});

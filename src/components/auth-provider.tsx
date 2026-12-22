'use client';

import type { ReactNode } from 'react';

import { ConvexAuthNextjsProvider } from '@convex-dev/auth/ssr/nextjs/client';
import { ConvexReactClient } from 'convex/react';
import { getFunctionName } from 'convex/server';

import { api } from '@/convex/_generated/api';

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
if (!convexUrl) {
  throw new Error('NEXT_PUBLIC_CONVEX_URL is not set');
}

const convex = new ConvexReactClient(convexUrl);
const isAuthenticatedFunctionName = getFunctionName(api.auth.isAuthenticated);

/**
 * Client-only on purpose: the package's server provider reads cookies, which would turn
 * every page into a dynamic hole. The access token loads in the browser instead.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    <ConvexAuthNextjsProvider
      client={convex}
      isAuthenticatedFunctionName={isAuthenticatedFunctionName}
    >
      {children}
    </ConvexAuthNextjsProvider>
  );
}

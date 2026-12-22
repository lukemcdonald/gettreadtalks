import 'server-only';
import type { AdminUser } from '@/services/auth/types';
import type {
  FunctionArgs,
  FunctionReference,
  FunctionReturnType,
} from 'convex/server';
import type { Route } from 'next';

import { isTokenExpiring } from '@convex-dev/auth/ssr';
import { fetchMutation, fetchQuery } from 'convex/nextjs';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { api } from '@/convex/_generated/api';
import {
  AUTH_JWT_COOKIE,
  hasSessionCookieHeader,
} from '@/services/auth/session-cookie';
import { isAdmin } from '@/services/auth/utils';

const hasSessionCookie = cache(async () => {
  const headerList = await headers();

  return hasSessionCookieHeader(headerList.get('cookie'));
});

/**
 * The signed-in user's Convex access token, or undefined when signed out.
 * Reads the cookie directly because the package's reader calls `connection()`,
 * which `'use cache: private'` queries forbid. Convex verifies the signature.
 */
const getAuthToken = cache(async () => {
  if (!(await hasSessionCookie())) {
    return;
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_JWT_COOKIE)?.value;

  // An expired token (a refresh the proxy could not complete) reads as signed out.
  return token && !isTokenExpiring(token, 0) ? token : undefined;
});

async function fetchAuthQuery<Query extends FunctionReference<'query'>>(
  query: Query,
  args: FunctionArgs<Query>
): Promise<FunctionReturnType<Query>> {
  return await fetchQuery(query, args, { token: await getAuthToken() });
}

async function fetchAuthMutation<
  Mutation extends FunctionReference<'mutation'>,
>(
  mutation: Mutation,
  args: FunctionArgs<Mutation>
): Promise<FunctionReturnType<Mutation>> {
  return await fetchMutation(mutation, args, { token: await getAuthToken() });
}

/**
 * The signed-in user, or null. Convex verifies the token and the session
 * before it returns a user, so a forged or revoked cookie reads as signed out.
 */
const getCurrentUser = cache(async () => {
  const token = await getAuthToken();

  if (!token) {
    return null;
  }

  try {
    return await fetchQuery(api.users.getCurrentUser, {}, { token });
  } catch {
    return null;
  }
});

/**
 * Require authentication and return the current user.
 * Redirects to login if not authenticated.
 *
 * @param redirectTo - URL to redirect to if not authenticated (default: '/login')
 * @returns User object
 */
const requireCurrentUser = async (redirectTo: Route<string> = '/login') => {
  const user = await getCurrentUser();

  if (!user) {
    redirect(redirectTo);
  }

  return user;
};

/**
 * Require admin access and return the current user.
 * Redirects to login if not authenticated, or home if not admin.
 *
 * @param redirectTo - URL to redirect to if not authenticated (default: '/login')
 * @returns Admin user object
 */
const requireAdminUser = async (
  redirectTo: Route<string> = '/login'
): Promise<AdminUser> => {
  const user = await getCurrentUser();

  if (!user) {
    redirect(redirectTo);
  }

  if (!isAdmin(user)) {
    redirect('/');
  }

  return user as AdminUser;
};

export {
  fetchAuthMutation,
  fetchAuthQuery,
  getAuthToken,
  getCurrentUser,
  requireAdminUser,
  requireCurrentUser,
};

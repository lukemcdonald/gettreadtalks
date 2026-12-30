import 'server-only';
import type {
  FunctionArgs,
  FunctionReference,
  FunctionReturnType,
} from 'convex/server';

import { isTokenExpiring } from '@convex-dev/auth/ssr';
import { fetchMutation, fetchQuery } from 'convex/nextjs';
import { cookies, headers } from 'next/headers';
import { redirect, unstable_rethrow } from 'next/navigation';
import { cache } from 'react';

import { api } from '@/convex/_generated/api';
import {
  AUTH_JWT_COOKIE,
  hasSessionCookieHeader,
} from '@/services/auth/session-cookie';
import { isAdmin, isRefusedTokenError } from '@/services/auth/utils';
import { reportUnexpectedError } from '@/services/errors';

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
 * Looks the user up once per request. Convex verifies the token and the session
 * before it returns a user, so a forged or revoked cookie reads as signed out.
 */
const loadCurrentUser = cache(async () => {
  const token = await getAuthToken();

  if (!token) {
    return { user: null };
  }

  try {
    return {
      user: await fetchQuery(api.users.getCurrentUser, {}, { token }),
    };
  } catch (error) {
    // An aborted prefetch rejects here too, and is not a failure.
    unstable_rethrow(error);

    if (isRefusedTokenError(error)) {
      return { user: null };
    }

    reportUnexpectedError(error);

    return { error, user: null };
  }
});

/** The signed-in user, or null, also when the lookup failed, so public pages still render. */
const getCurrentUser = async () => {
  const { user } = await loadCurrentUser();

  return user;
};

/** Throws when the lookup failed, so a signed-in user is not sent to log in again. */
const requireCurrentUser = async (redirectTo = '/login') => {
  const { error, user } = await loadCurrentUser();

  if (error) {
    throw error;
  }

  if (!user) {
    redirect(redirectTo);
  }

  return user;
};

const requireAdminUser = async (redirectTo?: string) => {
  const user = await requireCurrentUser(redirectTo);

  if (!isAdmin(user)) {
    redirect('/');
  }
};

export {
  fetchAuthMutation,
  fetchAuthQuery,
  getCurrentUser,
  requireAdminUser,
  requireCurrentUser,
};

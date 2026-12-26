import type { MutationCtx, QueryCtx } from '../../_generated/server';
import type { StatusType } from '../../lib/types';
import type { AdminUser, User } from './types';

import { getAuthUserId } from '@convex-dev/auth/server';

import { throwAuthRequired, throwForbidden } from '../../lib/errors';

export type UserRole = 'admin' | 'user';

export async function loadCurrentUser(
  ctx: QueryCtx | MutationCtx
): Promise<User | null> {
  const userId = await getAuthUserId(ctx);

  if (!userId) {
    return null;
  }

  return await ctx.db.get('users', userId);
}

export async function loadUserId(ctx: QueryCtx | MutationCtx) {
  const user = await requireAuth(ctx);
  return user._id;
}

export async function requireAuth(ctx: QueryCtx | MutationCtx) {
  const user = await loadCurrentUser(ctx);

  if (!user) {
    throwAuthRequired();
  }

  return user;
}

export function isAdmin(user: User | null): boolean {
  return user?.role === 'admin';
}

export function canViewContent(user: User | null, status: StatusType): boolean {
  return isAdmin(user) || status === 'published';
}

export async function requireAdmin(
  ctx: QueryCtx | MutationCtx
): Promise<AdminUser> {
  const user = await requireAuth(ctx);

  if (!isAdmin(user)) {
    throwForbidden('Admin access required');
  }

  return user as AdminUser;
}

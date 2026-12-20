import { v } from 'convex/values';

import { components } from '../../_generated/api';
import { internalMutation, mutation } from '../../_generated/server';
import {
  throwConvexError,
  throwNotFound,
  throwValidationError,
} from '../../lib/errors';
import { loadUserId } from '../auth/helpers';
import {
  destroyUserOwnedRows,
  favoriteTalkForUser,
  finishTalkForUser,
  unfavoriteTalkForUser,
  unfinishTalkForUser,
} from './helpers';
import { userRole } from './validators';

/**
 * Add a speaker to user favorites.
 */
export const favoriteSpeaker = mutation({
  args: {
    speakerId: v.id('speakers'),
  },
  handler: async (ctx, args) => {
    const userId = await loadUserId(ctx);

    const existing = await ctx.db
      .query('userFavoriteSpeakers')
      .withIndex('by_userId_and_speakerId', (q) =>
        q.eq('userId', userId).eq('speakerId', args.speakerId)
      )
      .first();

    if (existing) {
      throwValidationError('Speaker already favorited');
    }

    return await ctx.db.insert('userFavoriteSpeakers', {
      speakerId: args.speakerId,
      userId,
    });
  },
  returns: v.id('userFavoriteSpeakers'),
});

/**
 * Add a talk to user favorites.
 */
export const favoriteTalk = mutation({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (ctx, args) =>
    await favoriteTalkForUser(ctx, {
      talkId: args.talkId,
      userId: await loadUserId(ctx),
    }),
  returns: v.id('userFavoriteTalks'),
});

/**
 * Mark a talk as finished for the user.
 */
export const finishTalk = mutation({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (ctx, args) =>
    await finishTalkForUser(ctx, {
      talkId: args.talkId,
      userId: await loadUserId(ctx),
    }),
  returns: v.id('userFinishedTalks'),
});

/**
 * Remove a clip from user favorites.
 */
export const unfavoriteClip = mutation({
  args: {
    clipId: v.id('clips'),
  },
  handler: async (ctx, args) => {
    const userId = await loadUserId(ctx);

    const favorite = await ctx.db
      .query('userFavoriteClips')
      .withIndex('by_userId_and_clipId', (q) =>
        q.eq('userId', userId).eq('clipId', args.clipId)
      )
      .first();

    if (!favorite) {
      throwNotFound('Favorite not found', { resource: 'userFavoriteClips' });
    }

    await ctx.db.delete(favorite._id);

    return null;
  },
  returns: v.null(),
});

/**
 * Remove a speaker from user favorites.
 */
export const unfavoriteSpeaker = mutation({
  args: {
    speakerId: v.id('speakers'),
  },
  handler: async (ctx, args) => {
    const userId = await loadUserId(ctx);

    const favorite = await ctx.db
      .query('userFavoriteSpeakers')
      .withIndex('by_userId_and_speakerId', (q) =>
        q.eq('userId', userId).eq('speakerId', args.speakerId)
      )
      .first();

    if (!favorite) {
      throwNotFound('Favorite not found', { resource: 'userFavoriteSpeakers' });
    }

    await ctx.db.delete(favorite._id);

    return null;
  },
  returns: v.null(),
});

/**
 * Remove a talk from user favorites.
 */
export const unfavoriteTalk = mutation({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (ctx, args) =>
    await unfavoriteTalkForUser(ctx, {
      talkId: args.talkId,
      userId: await loadUserId(ctx),
    }),
  returns: v.null(),
});

/**
 * Unmark a talk as finished for the user.
 */
export const unfinishTalk = mutation({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (ctx, args) =>
    await unfinishTalkForUser(ctx, {
      talkId: args.talkId,
      userId: await loadUserId(ctx),
    }),
  returns: v.null(),
});

/**
 * Update the user's display name.
 */
export const updateUserProfile = mutation({
  args: {
    name: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await loadUserId(ctx);

    await ctx.db.patch('users', userId, { name: args.name.trim() });

    return null;
  },
  returns: v.null(),
});

/**
 * Delete the user's account after confirming their password: their email
 * addresses, sessions, favorites, finished talks, and user record.
 */
export const deleteUser = mutation({
  args: {
    password: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await loadUserId(ctx);
    const verified = await ctx.runMutation(
      components.authPassword.public.verifyPassword,
      { password: args.password, userId }
    );

    if (!verified.success) {
      if (verified.userError.error === 'RATE_LIMITED') {
        throwConvexError(429, 'Too many attempts. Please try again later.');
      }

      throwValidationError('Check your password and try again.', 'password');
    }

    await ctx.runMutation(components.authEmail.verifiedEmails.deleteUser, {
      userId,
    });

    const sessions = await ctx.runQuery(components.auth.public.listSessions, {
      userId,
    });
    await ctx.runMutation(components.auth.public.revokeSessions, {
      sessionIds: sessions.map((session) => session.sessionId),
    });

    await destroyUserOwnedRows(ctx, { userId });
    await ctx.db.delete('users', userId);

    return null;
  },
  returns: v.null(),
});

/**
 * Set a user's role (internal - no auth required).
 *
 * Use this to set the first admin or manage roles programmatically.
 * Can be called from Convex Dashboard or CLI:
 * - Dashboard: Functions → internal.model.users.mutations.setUserRoleInternal
 * - CLI: npx convex run internal.model.users.mutations.setUserRoleInternal '{"role":"admin","userId":"..."}'
 */
export const setUserRoleInternal = internalMutation({
  args: {
    role: userRole,
    userId: v.id('users'),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch('users', args.userId, { role: args.role });

    return args.userId;
  },
  returns: v.id('users'),
});

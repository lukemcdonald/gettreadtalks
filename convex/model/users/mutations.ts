import { v } from 'convex/values';

import { components, internal } from '../../_generated/api';
import { internalMutation, mutation } from '../../_generated/server';
import { throwNotFound, throwValidationError } from '../../lib/errors';
import { isClipTalkPublic } from '../../lib/filters';
import { loadUserId } from '../auth/helpers';
import {
  destroyUserOwnedRows,
  favoriteTalkForUser,
  finishTalkForUser,
  unfavoriteTalkForUser,
  unfinishTalkForUser,
  userClipQuery,
} from './helpers';
import { revokeMcpConnections } from './mcp/helpers';
import { userRole } from './validators';

export const favoriteClip = mutation({
  args: {
    clipId: v.id('clips'),
  },
  handler: async (ctx, args) => {
    const userId = await loadUserId(ctx);
    const clip = await ctx.db.get('clips', args.clipId);

    if (
      clip?.status !== 'published' ||
      !(await isClipTalkPublic(ctx, { clip }))
    ) {
      throwNotFound('Clip not found', {
        resource: 'clips',
        resourceId: args.clipId,
      });
    }

    const existing = await userClipQuery(ctx, {
      clipId: args.clipId,
      userId,
    }).first();

    if (existing) {
      throwValidationError('Clip already favorited');
    }

    return await ctx.db.insert('userFavoriteClips', {
      clipId: args.clipId,
      userId,
    });
  },
  returns: v.id('userFavoriteClips'),
});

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

export const unfavoriteClip = mutation({
  args: {
    clipId: v.id('clips'),
  },
  handler: async (ctx, args) => {
    const userId = await loadUserId(ctx);

    const favorite = await userClipQuery(ctx, {
      clipId: args.clipId,
      userId,
    }).first();

    if (!favorite) {
      throwNotFound('Favorite not found', { resource: 'userFavoriteClips' });
    }

    await ctx.db.delete(favorite._id);

    return null;
  },
  returns: v.null(),
});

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
 * addresses, sessions, MCP connections, favorites, finished talks, and user
 * record.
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

    // Return instead of throwing: a throw rolls back the attempt the rate limiter just counted.
    if (!verified.success) {
      return {
        error:
          verified.userError.error === 'RATE_LIMITED'
            ? ('RATE_LIMITED' as const)
            : ('INVALID_PASSWORD' as const),
      };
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

    await revokeMcpConnections(ctx, { userId });
    await destroyUserOwnedRows(ctx, { userId });
    await ctx.db.delete('users', userId);

    return null;
  },
  returns: v.union(
    v.null(),
    v.object({
      error: v.union(v.literal('INVALID_PASSWORD'), v.literal('RATE_LIMITED')),
    })
  ),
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

const vEmailPasswordMethod = v.object({
  name: v.literal('emailPassword'),
  profile: v.object({}),
});

/**
 * Create the app-owned user record for a new Convex Auth account. Email
 * lives in the auth email component, so the record starts with only a role.
 */
export const createUser = internalMutation({
  args: { method: vEmailPasswordMethod },
  handler: async (ctx) => await ctx.db.insert('users', { role: 'user' }),
  returns: v.id('users'),
});

/**
 * Send the welcome email on the first sign-in. Sign-up has no session or
 * verified email yet, so this is the first point where both exist.
 */
export const onSignIn = internalMutation({
  args: { method: vEmailPasswordMethod, userId: v.id('users') },
  handler: async (ctx, args) => {
    const user = await ctx.db.get('users', args.userId);

    if (!user || user.welcomedAt !== undefined) {
      return null;
    }

    await ctx.db.patch('users', args.userId, { welcomedAt: Date.now() });

    const email = await ctx.runQuery(
      components.authEmail.verifiedEmails.getPrimaryEmail,
      { userId: args.userId }
    );

    if (!email) {
      return null;
    }

    // Queued, so a failed send cannot roll back the sign-in.
    await ctx.scheduler.runAfter(0, internal.emails.sendWelcomeEmail, {
      email,
      name: user.name ?? email.split('@')[0] ?? email,
      userId: args.userId,
    });

    return null;
  },
  returns: v.null(),
});

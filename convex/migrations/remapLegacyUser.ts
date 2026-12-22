import type { Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';

import { v } from 'convex/values';

import { components } from '../_generated/api';
import { internalMutation } from '../_generated/server';
import { throwValidationError } from '../lib/errors';

const vTableCounts = v.object({
  moved: v.number(),
  skippedDuplicates: v.number(),
});

type TableCounts = typeof vTableCounts.type;

async function loadLegacyUser(ctx: MutationCtx, args: { email: string }) {
  const record: unknown = await ctx.runQuery(
    components.betterAuth.adapter.findOne,
    { model: 'user', where: [{ field: 'email', value: args.email }] }
  );

  if (!record || typeof record !== 'object' || !('_id' in record)) {
    throwValidationError(`No Better Auth user for ${args.email}`);
  }

  const role = 'role' in record ? record.role : undefined;

  return { isAdmin: role === 'admin', userId: String(record._id) };
}

async function loadUserIdByEmail(ctx: MutationCtx, args: { email: string }) {
  for await (const user of ctx.db.query('users')) {
    const email = await ctx.runQuery(
      components.authEmail.verifiedEmails.getPrimaryEmail,
      { userId: user._id }
    );

    if (email?.toLowerCase() === args.email) {
      return user._id;
    }
  }

  throwValidationError(`No Convex Auth user for ${args.email}`);
}

type RemapTable =
  | 'userFavoriteClips'
  | 'userFavoriteSpeakers'
  | 'userFavoriteTalks'
  | 'userFinishedTalks';

/**
 * Move one table's rows from the legacy id to the new id. A row the new user
 * already has, or a repeat within the legacy rows, is deleted instead, so the
 * move never makes a duplicate.
 */
async function remapRows<Row extends { _id: Id<RemapTable> }>(
  ctx: MutationCtx,
  args: {
    dryRun: boolean;
    findExisting: (row: Row) => Promise<unknown>;
    keyOf: (row: Row) => string;
    rows: Row[];
    userId: Id<'users'>;
  }
): Promise<TableCounts> {
  const existing = await Promise.all(
    args.rows.map(async (row) => Boolean(await args.findExisting(row)))
  );
  const seen = new Set<string>();
  const duplicates = args.rows.map((row, index) => {
    const key = args.keyOf(row);
    const duplicate = existing[index] || seen.has(key);
    seen.add(key);
    return duplicate;
  });

  if (!args.dryRun) {
    await Promise.all(
      args.rows.map((row, index) =>
        duplicates[index]
          ? ctx.db.delete(row._id)
          : ctx.db.patch(row._id, { userId: args.userId })
      )
    );
  }

  const skippedDuplicates = duplicates.filter(Boolean).length;

  return { moved: args.rows.length - skippedDuplicates, skippedDuplicates };
}

/**
 * Move a person's favorites, finished talks, and admin role from their Better
 * Auth account to their Convex Auth account, matched by email. Run with
 * `dryRun: true` first: it reports the counts and writes nothing.
 */
export const remapLegacyUser = internalMutation({
  args: { dryRun: v.boolean(), email: v.string() },
  handler: async (ctx, args) => {
    const email = args.email.trim().toLowerCase();
    const legacy = await loadLegacyUser(ctx, { email });
    const userId = await loadUserIdByEmail(ctx, { email });
    const legacyUserId = legacy.userId;
    const { dryRun } = args;

    const favoriteClips = await remapRows(ctx, {
      dryRun,
      findExisting: (row) =>
        ctx.db
          .query('userFavoriteClips')
          .withIndex('by_userId_and_clipId', (q) =>
            q.eq('userId', userId).eq('clipId', row.clipId)
          )
          .first(),
      keyOf: (row) => row.clipId,
      rows: await ctx.db
        .query('userFavoriteClips')
        .withIndex('by_userId_and_clipId', (q) => q.eq('userId', legacyUserId))
        .collect(),
      userId,
    });
    const favoriteSpeakers = await remapRows(ctx, {
      dryRun,
      findExisting: (row) =>
        ctx.db
          .query('userFavoriteSpeakers')
          .withIndex('by_userId_and_speakerId', (q) =>
            q.eq('userId', userId).eq('speakerId', row.speakerId)
          )
          .first(),
      keyOf: (row) => row.speakerId,
      rows: await ctx.db
        .query('userFavoriteSpeakers')
        .withIndex('by_userId_and_speakerId', (q) =>
          q.eq('userId', legacyUserId)
        )
        .collect(),
      userId,
    });
    const favoriteTalks = await remapRows(ctx, {
      dryRun,
      findExisting: (row) =>
        ctx.db
          .query('userFavoriteTalks')
          .withIndex('by_userId_and_talkId', (q) =>
            q.eq('userId', userId).eq('talkId', row.talkId)
          )
          .first(),
      keyOf: (row) => row.talkId,
      rows: await ctx.db
        .query('userFavoriteTalks')
        .withIndex('by_userId_and_talkId', (q) => q.eq('userId', legacyUserId))
        .collect(),
      userId,
    });
    const finishedTalks = await remapRows(ctx, {
      dryRun,
      findExisting: (row) =>
        ctx.db
          .query('userFinishedTalks')
          .withIndex('by_userId_and_talkId', (q) =>
            q.eq('userId', userId).eq('talkId', row.talkId)
          )
          .first(),
      keyOf: (row) => row.talkId,
      rows: await ctx.db
        .query('userFinishedTalks')
        .withIndex('by_userId', (q) => q.eq('userId', legacyUserId))
        .collect(),
      userId,
    });

    if (legacy.isAdmin && !dryRun) {
      await ctx.db.patch('users', userId, { role: 'admin' });
    }

    return {
      dryRun,
      favoriteClips,
      favoriteSpeakers,
      favoriteTalks,
      finishedTalks,
      legacyIsAdmin: legacy.isAdmin,
    };
  },
  returns: v.object({
    dryRun: v.boolean(),
    favoriteClips: vTableCounts,
    favoriteSpeakers: vTableCounts,
    favoriteTalks: vTableCounts,
    finishedTalks: vTableCounts,
    legacyIsAdmin: v.boolean(),
  }),
});

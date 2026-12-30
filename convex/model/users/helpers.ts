import type { Id } from '../../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../../_generated/server';

import { throwNotFound, throwValidationError } from '../../lib/errors';
import { isClipTalkPublic } from '../../lib/filters';
import { deleteAll } from '../../lib/utils';
import { toSpeakerSummary } from '../speakers/helpers';

async function loadTalkWithSpeakerSummary(
  ctx: QueryCtx,
  args: { talkId: Id<'talks'> }
) {
  const talk = await ctx.db.get(args.talkId);

  if (talk?.status !== 'published') {
    return null;
  }

  const speaker = talk.speakerId ? await ctx.db.get(talk.speakerId) : null;

  return { speaker: speaker ? toSpeakerSummary(speaker) : null, talk };
}

/**
 * The first `limit` rows whose content is still public. Loads a page of rows at
 * a time, so unpublished content never takes a place in the list.
 */
async function loadVisibleItems<TRow, TItem>(
  rows: TRow[],
  args: { limit: number; toItem: (row: TRow) => Promise<TItem | null> }
): Promise<TItem[]> {
  const items: TItem[] = [];

  for (
    let start = 0;
    start < rows.length && items.length < args.limit;
    start += args.limit
  ) {
    // oxlint-disable-next-line no-await-in-loop -- the next page loads only when this one falls short
    const page = await Promise.all(
      rows.slice(start, start + args.limit).map((row) => args.toItem(row))
    );

    items.push(...page.filter((item) => item !== null));
  }

  return items.slice(0, args.limit);
}

export async function listUserFavoriteClips(
  ctx: QueryCtx,
  args: {
    limit: number;
    userId: Id<'users'>;
  }
) {
  const rows = await ctx.db
    .query('userFavoriteClips')
    .withIndex('by_userId', (q) => q.eq('userId', args.userId))
    .order('desc')
    .collect();

  return await loadVisibleItems(rows, {
    limit: args.limit,
    toItem: async (row) => {
      const clip = await ctx.db.get(row.clipId);
      if (
        clip?.status !== 'published' ||
        !(await isClipTalkPublic(ctx, { clip }))
      ) {
        return null;
      }
      return {
        _id: clip._id,
        slug: clip.slug,
        title: clip.title,
      };
    },
  });
}

export async function listUserFavoriteSpeakers(
  ctx: QueryCtx,
  args: {
    limit: number;
    userId: Id<'users'>;
  }
) {
  const rows = await ctx.db
    .query('userFavoriteSpeakers')
    .withIndex('by_userId', (q) => q.eq('userId', args.userId))
    .order('desc')
    .collect();

  return await loadVisibleItems(rows, {
    limit: args.limit,
    toItem: async (row) => {
      const speaker = await ctx.db.get(row.speakerId);
      if (!speaker) {
        return null;
      }
      return {
        ...toSpeakerSummary(speaker),
        _id: speaker._id,
      };
    },
  });
}

export async function listUserFavoriteTalks(
  ctx: QueryCtx,
  args: {
    limit: number;
    userId: Id<'users'>;
  }
) {
  const rows = await ctx.db
    .query('userFavoriteTalks')
    .withIndex('by_userId', (q) => q.eq('userId', args.userId))
    .order('desc')
    .collect();

  return await loadVisibleItems(rows, {
    limit: args.limit,
    toItem: async (row) => {
      const loaded = await loadTalkWithSpeakerSummary(ctx, {
        talkId: row.talkId,
      });
      if (!loaded) {
        return null;
      }
      const { speaker, talk } = loaded;
      return {
        _id: talk._id,
        scripture: talk.scripture,
        slug: talk.slug,
        speaker,
        title: talk.title,
      };
    },
  });
}

export async function listUserFinishedTalks(
  ctx: QueryCtx,
  args: {
    limit: number;
    userId: Id<'users'>;
  }
) {
  const rows = await ctx.db
    .query('userFinishedTalks')
    .withIndex('by_userId', (q) => q.eq('userId', args.userId))
    .order('desc')
    .collect();

  return await loadVisibleItems(rows, {
    limit: args.limit,
    toItem: async (row) => {
      const loaded = await loadTalkWithSpeakerSummary(ctx, {
        talkId: row.talkId,
      });
      if (!loaded) {
        return null;
      }
      const { speaker, talk } = loaded;
      return {
        _id: talk._id,
        slug: talk.slug,
        speaker,
        title: talk.title,
      };
    },
  });
}

export async function destroyUserOwnedRows(
  ctx: MutationCtx,
  args: { userId: Id<'users'> }
) {
  const [clips, speakers, talks, finished] = await Promise.all([
    ctx.db
      .query('userFavoriteClips')
      .withIndex('by_userId_and_clipId', (q) => q.eq('userId', args.userId))
      .collect(),
    ctx.db
      .query('userFavoriteSpeakers')
      .withIndex('by_userId_and_speakerId', (q) => q.eq('userId', args.userId))
      .collect(),
    ctx.db
      .query('userFavoriteTalks')
      .withIndex('by_userId_and_talkId', (q) => q.eq('userId', args.userId))
      .collect(),
    ctx.db
      .query('userFinishedTalks')
      .withIndex('by_userId', (q) => q.eq('userId', args.userId))
      .collect(),
  ]);

  await deleteAll(ctx, {
    items: [...clips, ...speakers, ...talks, ...finished],
  });
}

export async function requirePublicClip(
  ctx: MutationCtx,
  args: { clipId: Id<'clips'> }
) {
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
}

async function requirePublishedTalk(
  ctx: MutationCtx,
  args: { talkId: Id<'talks'> }
) {
  const talk = await ctx.db.get('talks', args.talkId);

  if (!talk || talk.status !== 'published') {
    throwNotFound('Talk not found', {
      resource: 'talks',
      resourceId: args.talkId,
    });
  }
}

export function userClipQuery(
  ctx: QueryCtx,
  args: { clipId: Id<'clips'>; userId: Id<'users'> }
) {
  return ctx.db
    .query('userFavoriteClips')
    .withIndex('by_userId_and_clipId', (q) =>
      q.eq('userId', args.userId).eq('clipId', args.clipId)
    );
}

export function userTalkQuery(
  ctx: QueryCtx,
  args: {
    table: 'userFavoriteTalks' | 'userFinishedTalks';
    talkId: Id<'talks'>;
    userId: Id<'users'>;
  }
) {
  return ctx.db
    .query(args.table)
    .withIndex('by_userId_and_talkId', (q) =>
      q.eq('userId', args.userId).eq('talkId', args.talkId)
    );
}

export async function favoriteTalkForUser(
  ctx: MutationCtx,
  args: { talkId: Id<'talks'>; userId: Id<'users'> }
) {
  await requirePublishedTalk(ctx, { talkId: args.talkId });

  const existing = await userTalkQuery(ctx, {
    ...args,
    table: 'userFavoriteTalks',
  }).first();

  if (existing) {
    throwValidationError('Talk already favorited');
  }

  return await ctx.db.insert('userFavoriteTalks', args);
}

export async function finishTalkForUser(
  ctx: MutationCtx,
  args: { talkId: Id<'talks'>; userId: Id<'users'> }
) {
  await requirePublishedTalk(ctx, { talkId: args.talkId });

  const existing = await userTalkQuery(ctx, {
    ...args,
    table: 'userFinishedTalks',
  }).first();

  if (existing) {
    throwValidationError('Talk already marked as finished');
  }

  return await ctx.db.insert('userFinishedTalks', args);
}

export async function unfavoriteTalkForUser(
  ctx: MutationCtx,
  args: { talkId: Id<'talks'>; userId: Id<'users'> }
) {
  const favorite = await userTalkQuery(ctx, {
    ...args,
    table: 'userFavoriteTalks',
  }).first();

  if (!favorite) {
    throwNotFound('Favorite not found', { resource: 'userFavoriteTalks' });
  }

  await ctx.db.delete(favorite._id);

  return null;
}

export async function unfinishTalkForUser(
  ctx: MutationCtx,
  args: { talkId: Id<'talks'>; userId: Id<'users'> }
) {
  const finished = await userTalkQuery(ctx, {
    ...args,
    table: 'userFinishedTalks',
  }).first();

  if (!finished) {
    throwNotFound('Finished talk not found', {
      resource: 'userFinishedTalks',
    });
  }

  await ctx.db.delete(finished._id);

  return null;
}

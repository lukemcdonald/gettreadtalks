import type { Doc, Id } from '../../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../../_generated/server';

import { getOneFrom } from 'convex-helpers/server/relationships';
import { ConvexError } from 'convex/values';

import { components } from '../../_generated/api';
import { throwNotFound, throwValidationError } from '../../lib/errors';
import { getSiteUrl } from '../../lib/siteUrl';
import { deleteAll } from '../../lib/utils';

function toSpeakerSummary(speaker: Doc<'speakers'>) {
  return {
    firstName: speaker.firstName,
    lastName: speaker.lastName,
    slug: speaker.slug,
  };
}

async function loadTalkWithSpeakerSummary(
  ctx: QueryCtx,
  args: { talkId: Id<'talks'> }
) {
  const talk = await ctx.db.get(args.talkId);

  if (!talk) {
    return null;
  }

  const speaker = talk.speakerId ? await ctx.db.get(talk.speakerId) : null;

  return { speaker: speaker ? toSpeakerSummary(speaker) : null, talk };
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
    .withIndex('by_userId_and_clipId', (q) => q.eq('userId', args.userId))
    .take(args.limit);

  const enriched = await Promise.all(
    rows.map(async (row) => {
      const clip = await ctx.db.get(row.clipId);
      if (!clip) {
        return null;
      }
      return {
        _id: clip._id,
        favoriteId: row._id,
        slug: clip.slug,
        title: clip.title,
      };
    })
  );

  return enriched.filter((x) => x !== null);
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
    .withIndex('by_userId_and_speakerId', (q) => q.eq('userId', args.userId))
    .take(args.limit);

  const enriched = await Promise.all(
    rows.map(async (row) => {
      const speaker = await ctx.db.get(row.speakerId);
      if (!speaker) {
        return null;
      }
      return {
        ...toSpeakerSummary(speaker),
        _id: speaker._id,
        favoriteId: row._id,
      };
    })
  );

  return enriched.filter((x) => x !== null);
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
    .withIndex('by_userId_and_talkId', (q) => q.eq('userId', args.userId))
    .take(args.limit);

  const enriched = await Promise.all(
    rows.map(async (row) => {
      const loaded = await loadTalkWithSpeakerSummary(ctx, {
        talkId: row.talkId,
      });
      if (!loaded) {
        return null;
      }
      const { speaker, talk } = loaded;
      return {
        _id: talk._id,
        favoriteId: row._id,
        scripture: talk.scripture,
        slug: talk.slug,
        speaker,
        title: talk.title,
      };
    })
  );

  return enriched.filter((x) => x !== null);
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
    .take(args.limit);

  const enriched = await Promise.all(
    rows.map(async (row) => {
      const loaded = await loadTalkWithSpeakerSummary(ctx, {
        talkId: row.talkId,
      });
      if (!loaded) {
        return null;
      }
      const { speaker, talk } = loaded;
      return {
        _id: talk._id,
        finishedId: row._id,
        slug: talk.slug,
        speaker,
        title: talk.title,
      };
    })
  );

  return enriched.filter((x) => x !== null);
}

/**
 * Remove the rows a user owns: favorites and finished talks.
 */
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

  return talk;
}

function userTalkQuery(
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

/**
 * A talk as the user MCP tools return it: slugs to chain the next call and a
 * canonical URL.
 */
export function toMcpTalk(args: {
  speaker: Pick<Doc<'speakers'>, 'firstName' | 'lastName' | 'slug'> | null;
  talk: Pick<Doc<'talks'>, 'slug' | 'title'>;
}) {
  const { speaker, talk } = args;
  const path = speaker
    ? `/talks/${speaker.slug}/${talk.slug}`
    : `/talks/${talk.slug}`;

  return {
    speakerName: speaker ? `${speaker.firstName} ${speaker.lastName}` : null,
    speakerSlug: speaker?.slug ?? null,
    talkSlug: talk.slug,
    title: talk.title,
    url: `${getSiteUrl()}${path}`,
  };
}

/**
 * Find a published talk by its speaker and talk slugs, or throw a message an
 * MCP client can act on.
 */
export async function loadPublishedTalkBySlugs(
  ctx: QueryCtx,
  args: { speakerSlug: string; talkSlug: string }
) {
  const speaker = await getOneFrom(
    ctx.db,
    'speakers',
    'by_slug',
    args.speakerSlug
  );
  const talks = speaker
    ? await ctx.db
        .query('talks')
        .withIndex('by_slug', (q) => q.eq('slug', args.talkSlug))
        .take(20)
    : [];
  const talk = talks.find(
    (row) => row.speakerId === speaker?._id && row.status === 'published'
  );

  if (!(speaker && talk)) {
    throw new ConvexError(
      `No published talk "${args.talkSlug}" by speaker "${args.speakerSlug}". Use search_talks to find talk and speaker slugs.`
    );
  }

  return { speaker, talk };
}

/**
 * Add or remove a row in a user's talk list, leaving it alone when it already
 * matches, so repeating the call is harmless.
 */
export async function setUserTalkRow(
  ctx: MutationCtx,
  args: {
    present: boolean;
    table: 'userFavoriteTalks' | 'userFinishedTalks';
    talkId: Id<'talks'>;
    userId: Id<'users'>;
  }
) {
  const { present, ...row } = args;
  const existing = await userTalkQuery(ctx, row).first();

  if (present && !existing) {
    await ctx.db.insert(row.table, { talkId: row.talkId, userId: row.userId });
  }

  if (!present && existing) {
    await ctx.db.delete(existing._id);
  }
}

/**
 * Fail closed when an MCP credential outlives its user, so a token the
 * account deletion missed still cannot read or write.
 */
export async function requireUserForMcp(
  ctx: QueryCtx,
  args: { userId: Id<'users'> }
) {
  const user = await ctx.db.get('users', args.userId);

  if (!user) {
    throw new ConvexError('This TREAD Talks account no longer exists.');
  }

  return user;
}

/**
 * Revoke every connected agent and API key for a user. The component lists
 * one page at a time, so keep going until none are left.
 */
export async function revokeMcpConnections(
  ctx: MutationCtx,
  args: { userId: Id<'users'> }
) {
  let connections = await ctx.runQuery(components.mcp.grants.list, args);

  while (connections.length > 0) {
    for (const connection of connections) {
      // oxlint-disable-next-line no-await-in-loop -- nested component mutations run one at a time
      await ctx.runMutation(components.mcp.grants.revoke, {
        grantId: connection._id,
        userId: args.userId,
      });
    }

    // oxlint-disable-next-line no-await-in-loop -- read the next page after revoking this one
    connections = await ctx.runQuery(components.mcp.grants.list, args);
  }
}

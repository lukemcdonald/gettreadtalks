import type { Doc, Id } from '../../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../../_generated/server';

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

  const speaker = await ctx.db.get(talk.speakerId);

  return { speaker: speaker ? toSpeakerSummary(speaker) : null, talk };
}

export async function listUserFavoriteClips(
  ctx: QueryCtx,
  args: {
    limit: number;
    userId: string;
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

  return enriched.filter((x): x is NonNullable<typeof x> => x !== null);
}

export async function listUserFavoriteSpeakers(
  ctx: QueryCtx,
  args: {
    limit: number;
    userId: string;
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

  return enriched.filter((x): x is NonNullable<typeof x> => x !== null);
}

export async function listUserFavoriteTalks(
  ctx: QueryCtx,
  args: {
    limit: number;
    userId: string;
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

  return enriched.filter((x): x is NonNullable<typeof x> => x !== null);
}

export async function listUserFinishedTalks(
  ctx: QueryCtx,
  args: {
    limit: number;
    userId: string;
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

  return enriched.filter((x): x is NonNullable<typeof x> => x !== null);
}

/**
 * Remove app-owned rows keyed by Better Auth user id. Auth tables are
 * deleted by Better Auth itself.
 */
export async function destroyUserOwnedRows(
  ctx: MutationCtx,
  args: { userId: string }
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

import type { Doc, Id } from '../_generated/dataModel';
import type { QueryCtx } from '../_generated/server';

import { getOneFrom } from 'convex-helpers/server/relationships';

async function speakerHasPublicClip(
  ctx: QueryCtx,
  args: { speakerId: Id<'speakers'> }
) {
  const clips = ctx.db
    .query('clips')
    .withIndex('by_speakerId_and_status', (q) =>
      q.eq('speakerId', args.speakerId).eq('status', 'published')
    );

  for await (const clip of clips) {
    // oxlint-disable-next-line no-await-in-loop -- stop at the first public clip
    if (await isClipTalkPublic(ctx, { clip })) {
      return true;
    }
  }

  return false;
}

/** Keeps the items that `accept` resolves true for, in order. */
async function filterAsync<T>(
  items: T[],
  accept: (item: T) => Promise<boolean>
): Promise<T[]> {
  const accepted = await Promise.all(items.map((item) => accept(item)));

  return items.filter((_, index) => accepted[index]);
}

export async function filterSpeakersWithPublicContent(
  ctx: QueryCtx,
  args: { speakers: Doc<'speakers'>[] }
): Promise<Doc<'speakers'>[]> {
  return await filterAsync(args.speakers, async (speaker) => {
    const talk = await ctx.db
      .query('talks')
      .withIndex('by_speakerId_and_status', (q) =>
        q.eq('speakerId', speaker._id).eq('status', 'published')
      )
      .first();

    return (
      talk !== null ||
      (await speakerHasPublicClip(ctx, { speakerId: speaker._id }))
    );
  });
}

/** True when the clip has no parent talk, or a published one. */
export async function isClipTalkPublic(
  ctx: QueryCtx,
  args: { clip: Doc<'clips'> }
) {
  if (!args.clip.talkId) {
    return true;
  }

  const talk = await ctx.db.get('talks', args.clip.talkId);

  return talk?.status === 'published';
}

export async function filterClipsWithPublishedTalk(
  ctx: QueryCtx,
  args: { clips: Doc<'clips'>[] }
): Promise<Doc<'clips'>[]> {
  return await filterAsync(args.clips, (clip) =>
    isClipTalkPublic(ctx, { clip })
  );
}

export async function hasPublishedTalkInCollection(
  ctx: QueryCtx,
  args: { collectionId: Id<'collections'> }
) {
  const talk = await ctx.db
    .query('talks')
    .withIndex('by_collectionId_and_status', (q) =>
      q.eq('collectionId', args.collectionId).eq('status', 'published')
    )
    .first();

  return talk !== null;
}

export async function filterCollectionsWithPublishedTalks(
  ctx: QueryCtx,
  args: { collections: Doc<'collections'>[] }
): Promise<Doc<'collections'>[]> {
  return await filterAsync(args.collections, ({ _id }) =>
    hasPublishedTalkInCollection(ctx, { collectionId: _id })
  );
}

export async function hasPublishedTalkOnTopic(
  ctx: QueryCtx,
  args: { topicId: Id<'topics'> }
) {
  for await (const entry of ctx.db
    .query('talksOnTopics')
    .withIndex('by_topicId', (q) => q.eq('topicId', args.topicId))) {
    const talk = await ctx.db.get('talks', entry.talkId);

    if (talk?.status === 'published') {
      return true;
    }
  }

  return false;
}

export async function filterTopicsWithPublishedTalks(
  ctx: QueryCtx,
  args: { topics: Doc<'topics'>[] }
): Promise<Doc<'topics'>[]> {
  return await filterAsync(args.topics, ({ _id }) =>
    hasPublishedTalkOnTopic(ctx, { topicId: _id })
  );
}

/** Ids of the speakers matching the given slugs; unknown slugs are skipped. */
export async function loadSpeakerIdsBySlugs(
  ctx: QueryCtx,
  args: { speakerSlugs: string[] }
) {
  const speakers = await Promise.all(
    args.speakerSlugs.map((slug) =>
      getOneFrom(ctx.db, 'speakers', 'by_slug', slug)
    )
  );

  return new Set(speakers.flatMap((speaker) => (speaker ? [speaker._id] : [])));
}

/** Ids of the talks on any of the given topics; unknown slugs are skipped. */
export async function loadTalkIdsByTopicSlugs(
  ctx: QueryCtx,
  args: { topicSlugs: string[] }
): Promise<Set<Id<'talks'>>> {
  const topics = await Promise.all(
    args.topicSlugs.map((slug) => getOneFrom(ctx.db, 'topics', 'by_slug', slug))
  );
  const validTopics = topics.filter((t): t is Doc<'topics'> => t !== null);

  const entriesByTopic = await Promise.all(
    validTopics.map((topic) =>
      ctx.db
        .query('talksOnTopics')
        .withIndex('by_topicId', (q) => q.eq('topicId', topic._id))
        .collect()
    )
  );

  return new Set(entriesByTopic.flat().map((entry) => entry.talkId));
}

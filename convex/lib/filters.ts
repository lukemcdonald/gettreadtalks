import type { Doc, Id } from '../_generated/dataModel';
import type { QueryCtx } from '../_generated/server';

import { getOneFrom } from 'convex-helpers/server/relationships';

/**
 * A published clip counts when it has no parent talk, or that talk is published.
 * Stops at the first match.
 */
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

/**
 * Keep speakers with a published talk or a public clip.
 * Building block for listPublishedSpeakers / searchPublishedSpeakers.
 */
export async function filterSpeakersWithPublicContent(
  ctx: QueryCtx,
  args: { speakers: Doc<'speakers'>[] }
): Promise<Doc<'speakers'>[]> {
  const results = await Promise.all(
    args.speakers.map(async (speaker) => {
      const hasTalks = await ctx.db
        .query('talks')
        .withIndex('by_speakerId_and_status', (q) =>
          q.eq('speakerId', speaker._id).eq('status', 'published')
        )
        .first();

      if (hasTalks) {
        return speaker;
      }

      const hasClips = await speakerHasPublicClip(ctx, {
        speakerId: speaker._id,
      });

      if (hasClips) {
        return speaker;
      }

      return null;
    })
  );

  return results.filter(
    (speaker): speaker is Doc<'speakers'> => speaker !== null
  );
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

/**
 * Keep a clip with no parent talk, or a published parent talk.
 * Building block for listPublishedClips / searchPublishedClips.
 */
export async function filterClipsWithPublishedTalk(
  ctx: QueryCtx,
  args: { clips: Doc<'clips'>[] }
): Promise<Doc<'clips'>[]> {
  const results = await Promise.all(
    args.clips.map(async (clip) =>
      (await isClipTalkPublic(ctx, { clip })) ? clip : null
    )
  );

  return results.filter((c): c is Doc<'clips'> => c !== null);
}

/**
 * Filter collections to only those with at least one published talk.
 * Building block for listPublishedCollectionsPage.
 */
export async function filterCollectionsWithPublishedTalks(
  ctx: QueryCtx,
  args: { collections: Doc<'collections'>[] }
): Promise<Doc<'collections'>[]> {
  const results = await Promise.all(
    args.collections.map(async (collection) => {
      const hasTalks = await ctx.db
        .query('talks')
        .withIndex('by_collectionId_and_status', (q) =>
          q.eq('collectionId', collection._id).eq('status', 'published')
        )
        .first();

      return hasTalks ? collection : null;
    })
  );

  return results.filter((c): c is Doc<'collections'> => c !== null);
}

/**
 * Filter topics to only those with at least one published talk.
 * Building block for listPublishedTopics / searchPublishedTopics.
 */
export async function filterTopicsWithPublishedTalks(
  ctx: QueryCtx,
  args: { topics: Doc<'topics'>[] }
): Promise<Doc<'topics'>[]> {
  const results = await Promise.all(
    args.topics.map(async (topic) => {
      for await (const entry of ctx.db
        .query('talksOnTopics')
        .withIndex('by_topicId', (q) => q.eq('topicId', topic._id))) {
        const talk = await ctx.db.get('talks', entry.talkId);

        if (talk?.status === 'published') {
          return topic;
        }
      }

      return null;
    })
  );

  return results.filter((topic): topic is Doc<'topics'> => topic !== null);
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

/**
 * Get talk IDs that match any of the given topic slugs.
 * Returns null if no valid topics found (to signal "no results").
 */
export async function getTalkIdsByTopicSlugs(
  ctx: QueryCtx,
  args: { topicSlugs: string[] }
): Promise<Set<Id<'talks'>> | null> {
  const topics = await Promise.all(
    args.topicSlugs.map((slug) => getOneFrom(ctx.db, 'topics', 'by_slug', slug))
  );
  const validTopics = topics.filter((t): t is Doc<'topics'> => t !== null);

  if (validTopics.length === 0) {
    return null;
  }

  const talkIds = new Set<Id<'talks'>>();
  const entriesByTopic = await Promise.all(
    validTopics.map((topic) =>
      ctx.db
        .query('talksOnTopics')
        .withIndex('by_topicId', (q) => q.eq('topicId', topic._id))
        .collect()
    )
  );

  for (const entries of entriesByTopic) {
    for (const entry of entries) {
      talkIds.add(entry.talkId);
    }
  }

  return talkIds;
}

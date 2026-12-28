import type { Doc, Id } from '../../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../../_generated/server';
import type { StatusFilterType } from '../../lib/types';
import type { SearchArgs, StatusSearchArgs } from '../search/helpers';
import type { TalkFormat } from './validators';
import type { PaginationOptions, WithoutSystemFields } from 'convex/server';

import { asyncMap } from 'convex-helpers';
import { getAll, getManyVia } from 'convex-helpers/server/relationships';

import { getSiteUrl } from '../../lib/siteUrl';
import {
  deleteAll,
  enrichWithSpeaker,
  getOrThrow,
  loadUntilFull,
} from '../../lib/utils';
import {
  DEFAULT_SEARCH_LIMIT,
  searchTitleQuery,
  uniqueById,
} from '../search/helpers';
import { searchPublishedSpeakers, searchSpeakers } from '../speakers/helpers';
import { talkFormats } from './validators';

export function buildTalkEditUrl(talkId: Id<'talks'>) {
  return `${getSiteUrl()}/manage/talks/${talkId}`;
}

export async function loadTalkWithSameMedia(
  ctx: QueryCtx,
  args: { excludeId?: Id<'talks'>; mediaId?: string; mediaUrl: string }
) {
  const { excludeId, mediaId, mediaUrl } = args;
  const sameLinkTalks = await ctx.db
    .query('talks')
    .withIndex('by_mediaUrl', (q) => q.eq('mediaUrl', mediaUrl))
    .take(2);
  const sameLinkTalk = sameLinkTalks.find((talk) => talk._id !== excludeId);

  if (sameLinkTalk || !mediaId) {
    return sameLinkTalk ?? null;
  }

  const sameIdTalks = await ctx.db
    .query('talks')
    .withIndex('by_mediaId', (q) => q.eq('mediaId', mediaId))
    .take(2);

  return sameIdTalks.find((talk) => talk._id !== excludeId) ?? null;
}

function publishedTalksQuery(ctx: QueryCtx) {
  return ctx.db
    .query('talks')
    .withIndex('by_status_and_publishedAt', (q) => q.eq('status', 'published'))
    .order('desc');
}

export function talksByStatusQuery(
  ctx: QueryCtx,
  args: { status: StatusFilterType }
) {
  const { status } = args;

  if (status === 'all') {
    return ctx.db.query('talks').order('desc');
  }

  return ctx.db
    .query('talks')
    .withIndex('by_status_and_publishedAt', (q) => q.eq('status', status))
    .order('desc');
}

export async function listPublishedTalks(ctx: QueryCtx) {
  return await publishedTalksQuery(ctx).collect();
}

export async function listPublishedTalksPage(
  ctx: QueryCtx,
  args: { paginationOpts: PaginationOptions }
) {
  return await publishedTalksQuery(ctx).paginate(args.paginationOpts);
}

function publishedTalksForCollectionQuery(
  ctx: QueryCtx,
  args: { collectionId: Id<'collections'> }
) {
  return ctx.db
    .query('talks')
    .withIndex('by_collectionId_and_collectionOrder', (q) =>
      q.eq('collectionId', args.collectionId)
    )
    .filter((q) => q.eq(q.field('status'), 'published'));
}

export async function listPublishedTalksForCollection(
  ctx: QueryCtx,
  args: {
    collectionId: Id<'collections'>;
    limit?: number;
  }
) {
  const talks = publishedTalksForCollectionQuery(ctx, {
    collectionId: args.collectionId,
  });

  return await (args.limit ? talks.take(args.limit) : talks.collect());
}

export async function listTalksForCollection(
  ctx: QueryCtx,
  args: { collectionId: Id<'collections'> }
) {
  return await ctx.db
    .query('talks')
    .withIndex('by_collectionId_and_status', (q) =>
      q.eq('collectionId', args.collectionId)
    )
    .collect();
}

export async function listPublishedTalksForTopic(
  ctx: QueryCtx,
  args: { topicId: Id<'topics'> }
) {
  const talks = await getManyVia(
    ctx.db,
    'talksOnTopics',
    'talkId',
    'by_topicId',
    args.topicId,
    'topicId'
  );

  return talks.filter(
    (talk): talk is Doc<'talks'> => talk !== null && talk.status === 'published'
  );
}

const TALKS_PER_TOPIC = 24;

/** Published talks that share any of the given topics, excluding listed ids. */
export async function listPublishedTalksForTopics(
  ctx: QueryCtx,
  args: {
    excludeTalkIds?: Iterable<string>;
    topicIds: Id<'topics'>[];
  }
) {
  if (args.topicIds.length === 0) {
    return [];
  }

  const excludedTalkIds = new Set(args.excludeTalkIds);
  const takePerTopic = TALKS_PER_TOPIC + excludedTalkIds.size;

  const talkPages = await Promise.all(
    args.topicIds.map(async (topicId) => {
      const joins = await ctx.db
        .query('talksOnTopics')
        .withIndex('by_topicId', (q) => q.eq('topicId', topicId))
        .order('desc')
        .take(takePerTopic);

      const talks = await Promise.all(
        joins.map((join) => ctx.db.get('talks', join.talkId))
      );

      return talks.filter(
        (talk): talk is Doc<'talks'> =>
          talk !== null &&
          talk.status === 'published' &&
          !excludedTalkIds.has(talk._id)
      );
    })
  );

  return uniqueById(talkPages.flat());
}

export async function searchTalks(ctx: QueryCtx, args: StatusSearchArgs) {
  return await ctx.db
    .query('talks')
    .withSearchIndex(
      'search_title',
      searchTitleQuery(args.queryText, args.status)
    )
    .take(args.limit);
}

type PublishedTalkSearchArgs = SearchArgs & {
  format?: Doc<'talks'>['format'];
};

type TalkSearchArgs = StatusSearchArgs & {
  format?: Doc<'talks'>['format'];
};

export async function searchPublishedTalks(
  ctx: QueryCtx,
  args: PublishedTalkSearchArgs
) {
  return await loadUntilFull(
    ctx.db
      .query('talks')
      .withSearchIndex(
        'search_title',
        searchTitleQuery(args.queryText, 'published')
      ),
    async (talk) => {
      if (args.format && talk.format !== args.format) {
        return false;
      }

      const speaker = talk.speakerId
        ? await ctx.db.get('speakers', talk.speakerId)
        : null;

      return speaker !== null;
    },
    args.limit
  );
}

function talksForSpeakerQuery(
  ctx: QueryCtx,
  args: {
    speakerId: Id<'speakers'>;
    status?: StatusFilterType;
  }
) {
  return ctx.db.query('talks').withIndex('by_speakerId_and_status', (q) => {
    const bySpeaker = q.eq('speakerId', args.speakerId);

    return args.status && args.status !== 'all'
      ? bySpeaker.eq('status', args.status)
      : bySpeaker;
  });
}

async function loadTalksByNamedSpeakers(ctx: QueryCtx, args: TalkSearchArgs) {
  const searchSpeakersByName =
    args.status === 'published' ? searchPublishedSpeakers : searchSpeakers;
  const speakers = await searchSpeakersByName(ctx, {
    limit: DEFAULT_SEARCH_LIMIT,
    queryText: args.queryText,
  });

  if (speakers.length === 0) {
    return [];
  }

  const speakerTalkPages = await Promise.all(
    speakers.map((speaker) => {
      const talks = talksForSpeakerQuery(ctx, {
        speakerId: speaker._id,
        status: args.status,
      });

      if (!args.format) {
        return talks.take(args.limit);
      }

      return loadUntilFull(
        talks,
        (talk) => talk.format === args.format,
        args.limit
      );
    })
  );
  return uniqueById(speakerTalkPages.flat()).slice(0, args.limit);
}

/** Title matches plus talks by speakers whose names match. */
export async function searchTalksByTitleOrSpeaker(
  ctx: QueryCtx,
  args: TalkSearchArgs
) {
  const [titleHits, speakerTalks] = await Promise.all([
    args.status === 'published'
      ? searchPublishedTalks(ctx, {
          format: args.format,
          limit: args.limit,
          queryText: args.queryText,
        })
      : searchTalks(ctx, {
          limit: args.limit,
          queryText: args.queryText,
          status: args.status,
        }),
    loadTalksByNamedSpeakers(ctx, {
      format: args.format,
      limit: args.limit,
      queryText: args.queryText,
      status: args.status,
    }),
  ]);

  return uniqueById<Doc<'talks'>>([...titleHits, ...speakerTalks]).slice(
    0,
    args.limit
  );
}

function toSearchWords(text: string) {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

function hasWordStartingWith(text: string, terms: string[]) {
  const words = toSearchWords(text);

  return terms.some((term) => words.some((word) => word.startsWith(term)));
}

/**
 * Keeps loaded talks whose title or speaker name has a word starting with a
 * search term, so a search inside a list is not capped by a site-wide search.
 */
export async function filterTalksByTitleOrSpeaker(
  ctx: QueryCtx,
  args: { queryText: string; talks: Doc<'talks'>[] }
) {
  const terms = toSearchWords(args.queryText);
  const speakerIds = [
    ...new Set(args.talks.flatMap((talk) => talk.speakerId ?? [])),
  ];
  const speakers = await getAll(ctx.db, speakerIds);
  const speakerNames = new Map(
    speakers.flatMap((speaker) =>
      speaker ? [[speaker._id, `${speaker.firstName} ${speaker.lastName}`]] : []
    )
  );

  return args.talks.filter((talk) => {
    const speakerName = talk.speakerId
      ? speakerNames.get(talk.speakerId)
      : undefined;

    return (
      speakerName !== undefined &&
      (hasWordStartingWith(talk.title, terms) ||
        hasWordStartingWith(speakerName, terms))
    );
  });
}

export async function searchPublishedTalksByTitleOrSpeaker(
  ctx: QueryCtx,
  args: PublishedTalkSearchArgs
) {
  return await searchTalksByTitleOrSpeaker(ctx, {
    format: args.format,
    limit: args.limit,
    queryText: args.queryText,
    status: 'published',
  });
}

export async function enrichWithTopics<T extends { _id: Id<'talks'> }>(
  ctx: QueryCtx,
  args: { talks: T[] }
): Promise<(T & { topicSlugs: string[] })[]> {
  return await asyncMap(args.talks, async (talk: T) => {
    const topics = await getManyVia(
      ctx.db,
      'talksOnTopics',
      'topicId',
      'by_talkId',
      talk._id,
      'talkId'
    );

    const topicSlugs = topics
      .filter((topic): topic is Doc<'topics'> => topic !== null)
      .map((topic) => topic.slug);

    return { ...talk, topicSlugs };
  });
}

export async function enrichWithSpeakerAndTopics<
  T extends { _id: Id<'talks'>; speakerId?: Id<'speakers'> },
>(ctx: QueryCtx, args: { talks: T[] }) {
  return await enrichWithTopics(ctx, {
    talks: await enrichWithSpeaker(ctx, { items: args.talks }),
  });
}

function collectionTitleForTalk(
  collectionId: Id<'collections'> | undefined,
  titlesByCollectionId: Map<Id<'collections'>, string>
) {
  if (!collectionId) {
    return null;
  }

  return titlesByCollectionId.get(collectionId) ?? null;
}

async function featuredClipTitleForTalk(
  ctx: QueryCtx,
  args: { talkId: Id<'talks'> }
) {
  const clip = await ctx.db
    .query('clips')
    .withIndex('by_talkId', (q) => q.eq('talkId', args.talkId))
    .first();

  return clip?.title ?? null;
}

async function loadCollectionTitles(
  ctx: QueryCtx,
  args: { talks: { collectionId?: Id<'collections'> }[] }
) {
  const collectionIds = [
    ...new Set(
      args.talks.flatMap((talk) =>
        talk.collectionId ? [talk.collectionId] : []
      )
    ),
  ];
  const collections = await Promise.all(
    collectionIds.map((collectionId) => ctx.db.get('collections', collectionId))
  );

  return new Map(
    collections.flatMap((collection) =>
      collection ? [[collection._id, collection.title] as const] : []
    )
  );
}

export async function enrichTalksForAdmin(
  ctx: QueryCtx,
  args: { talks: Doc<'talks'>[] }
) {
  const talksWithTopics = await enrichWithSpeakerAndTopics(ctx, {
    talks: args.talks,
  });
  const titlesByCollectionId = await loadCollectionTitles(ctx, {
    talks: talksWithTopics,
  });

  return await asyncMap(talksWithTopics, async (talk) => ({
    ...talk,
    collectionTitle: collectionTitleForTalk(
      talk.collectionId,
      titlesByCollectionId
    ),
    featuredClipTitle: await featuredClipTitleForTalk(ctx, {
      talkId: talk._id,
    }),
  }));
}

const MINIMUM_PUBLISHED_TALK_FORMATS = 2;

async function findPublishedTalkForFormat(
  ctx: QueryCtx,
  args: { format: TalkFormat }
) {
  return await ctx.db
    .query('talks')
    .withIndex('by_format_status_and_publishedAt', (q) =>
      q.eq('format', args.format).eq('status', 'published')
    )
    .first();
}

/** True when published talks use enough formats for the public filter to help. */
export async function hasMultiplePublishedTalkFormats(ctx: QueryCtx) {
  const matches = await Promise.all(
    talkFormats.map((format) => findPublishedTalkForFormat(ctx, { format }))
  );
  const publishedFormats = matches.filter((talk) => talk !== null);

  return publishedFormats.length >= MINIMUM_PUBLISHED_TALK_FORMATS;
}

/** Inserts a transcript row and flags the talk so listings never read transcript text. */
export async function insertTalkTranscript(
  ctx: MutationCtx,
  args: { fields: WithoutSystemFields<Doc<'talkTranscripts'>> }
) {
  const transcriptId = await ctx.db.insert('talkTranscripts', args.fields);

  await ctx.db.patch('talks', args.fields.talkId, { hasTranscript: true });

  return transcriptId;
}

/**
 * Deletes a talk with its study, transcripts, fetches, topic links, favorites
 * and finished marks. Its clips stay without a talk. Those of an unpublished
 * talk were hidden with it, so they become drafts instead of going public.
 */
export async function deleteTalkWithRelations(
  ctx: MutationCtx,
  talk: Doc<'talks'>
) {
  const talkId = talk._id;
  const [
    clips,
    favorites,
    features,
    fetches,
    finished,
    talksOnTopics,
    transcripts,
  ] = await Promise.all([
    ctx.db
      .query('clips')
      .withIndex('by_talkId', (q) => q.eq('talkId', talkId))
      .collect(),
    ctx.db
      .query('userFavoriteTalks')
      .withIndex('by_talkId', (q) => q.eq('talkId', talkId))
      .collect(),
    ctx.db
      .query('talkFeatures')
      .withIndex('by_talkId_and_kind', (q) => q.eq('talkId', talkId))
      .collect(),
    ctx.db
      .query('talkTranscriptFetches')
      .withIndex('by_talkId', (q) => q.eq('talkId', talkId))
      .collect(),
    ctx.db
      .query('userFinishedTalks')
      .withIndex('by_talkId', (q) => q.eq('talkId', talkId))
      .collect(),
    ctx.db
      .query('talksOnTopics')
      .withIndex('by_talkId', (q) => q.eq('talkId', talkId))
      .collect(),
    ctx.db
      .query('talkTranscripts')
      .withIndex('by_talkId', (q) => q.eq('talkId', talkId))
      .collect(),
  ]);

  await Promise.all(
    clips.map((clip) =>
      ctx.db.patch(clip._id, {
        status: talk.status === 'published' ? clip.status : 'draft',
        talkId: undefined,
      })
    )
  );
  await deleteAll(ctx, { items: favorites });
  await deleteAll(ctx, { items: features });
  await deleteAll(ctx, { items: fetches });
  await deleteAll(ctx, { items: finished });
  await deleteAll(ctx, { items: talksOnTopics });
  await deleteAll(ctx, { items: transcripts });
  await ctx.db.delete(talkId);
}

/** Makes these the talk's only topics. */
export async function setTalkTopics(
  ctx: MutationCtx,
  args: {
    talkId: Id<'talks'>;
    topicIds: Id<'topics'>[];
  }
) {
  const uniqueTopicIds = [...new Set(args.topicIds)];

  await Promise.all(
    uniqueTopicIds.map((topicId) =>
      getOrThrow(ctx, {
        id: topicId,
        table: 'topics',
      })
    )
  );

  const existing = await ctx.db
    .query('talksOnTopics')
    .withIndex('by_talkId', (q) => q.eq('talkId', args.talkId))
    .collect();

  const existingIds = new Set(existing.map((row) => row.topicId));
  const nextIds = new Set(uniqueTopicIds);

  await Promise.all(
    existing
      .filter((row) => !nextIds.has(row.topicId))
      .map((row) => ctx.db.delete(row._id))
  );

  await Promise.all(
    uniqueTopicIds
      .filter((topicId) => !existingIds.has(topicId))
      .map((topicId) =>
        ctx.db.insert('talksOnTopics', {
          talkId: args.talkId,
          topicId,
        })
      )
  );
}

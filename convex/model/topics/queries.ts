import type { TopicSortOption } from '../../lib/sort';

import { asyncMap } from 'convex-helpers';
import { getOneFrom } from 'convex-helpers/server/relationships';
import {
  paginationOptsValidator,
  paginationResultValidator,
} from 'convex/server';
import { v } from 'convex/values';

import { query } from '../../_generated/server';
import { getTopicComparator } from '../../lib/sort';
import { enrichWithSpeaker, paginateArray } from '../../lib/utils';
import { talkWithSpeakerValidator } from '../../lib/validators/query';
import { doc } from '../../lib/validators/schema';
import { requireAdmin } from '../auth/helpers';
import {
  LIST_SEARCH_LIMIT,
  listAllAdmin,
  normalizeSearchQuery,
} from '../search/helpers';
import {
  listPublishedTalksForTopic,
  searchPublishedTalksByTitleOrSpeaker,
} from '../talks/helpers';
import {
  enrichTopicsForAdmin,
  listPublishedTopics,
  searchPublishedTopics,
  searchTopics,
} from './helpers';

export const getTopic = query({
  args: {
    id: v.id('topics'),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return await ctx.db.get('topics', args.id);
  },
  returns: doc('topics').nullable(),
});

export const getTopicBySlug = query({
  args: {
    paginationOpts: paginationOptsValidator,
    search: v.optional(v.string()),
    slug: v.string(),
  },
  handler: async (ctx, args) => {
    const { paginationOpts, search, slug } = args;
    const queryText = normalizeSearchQuery(search ?? '');

    const topic = await getOneFrom(ctx.db, 'topics', 'by_slug', slug);

    if (!topic) {
      return null;
    }

    let publishedTalks = await listPublishedTalksForTopic(ctx, {
      topicId: topic._id,
    });

    if (queryText) {
      const matches = await searchPublishedTalksByTitleOrSpeaker(ctx, {
        limit: LIST_SEARCH_LIMIT,
        queryText,
      });
      const matchIds = new Set(matches.map((talk) => talk._id));
      publishedTalks = publishedTalks.filter((talk) => matchIds.has(talk._id));
    }

    const filteredTalks = await enrichWithSpeaker(ctx, {
      items: publishedTalks,
    });

    const { continueCursor, isDone, page } = paginateArray(
      filteredTalks,
      paginationOpts.cursor,
      paginationOpts.numItems
    );

    return {
      continueCursor,
      isDone,
      page,
      topic,
      totalTalks: filteredTalks.length,
    };
  },
  returns: v.nullable(
    v.object({
      continueCursor: v.string(),
      isDone: v.boolean(),
      page: v.array(talkWithSpeakerValidator),
      topic: doc('topics'),
      totalTalks: v.number(),
    })
  ),
});

const topicAdminPageValidator = paginationResultValidator(
  v.object({
    talkCount: v.number(),
    topic: doc('topics'),
  })
);

/** Talk counts cover every status. */
export const listAllTopics = query({
  args: {
    paginationOpts: paginationOptsValidator,
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) =>
    await listAllAdmin(ctx, {
      enrich: (page) => enrichTopicsForAdmin(ctx, { topics: page }),
      listPage: () =>
        ctx.db
          .query('topics')
          .withIndex('by_title')
          .order('asc')
          .paginate(args.paginationOpts),
      paginationOpts: args.paginationOpts,
      search: args.search,
      searchItems: (queryText) =>
        searchTopics(ctx, {
          limit: LIST_SEARCH_LIMIT,
          queryText,
        }),
    }),
  returns: topicAdminPageValidator,
});

export const listTopicSlugs = query({
  args: {},
  handler: async (ctx) => {
    const topics = await listPublishedTopics(ctx, {});

    return topics.map((topic) => ({
      slug: topic.slug,
      updatedAt: topic.updatedAt ?? topic._creationTime,
    }));
  },
  returns: v.array(
    v.object({
      slug: v.string(),
      updatedAt: v.number(),
    })
  ),
});

export const listTopicsWithCount = query({
  args: {
    limit: v.optional(v.number()),
    search: v.optional(v.string()),
    sort: v.optional(
      v.union(
        v.literal('alphabetical'),
        v.literal('least-talks'),
        v.literal('most-talks')
      )
    ),
  },
  handler: async (ctx, args) => {
    const { limit = 100, search, sort = 'alphabetical' } = args;
    const queryText = normalizeSearchQuery(search ?? '');

    const topics = queryText
      ? await searchPublishedTopics(ctx, {
          limit,
          queryText,
        })
      : await listPublishedTopics(ctx, { limit });

    const topicsWithCounts = await asyncMap(topics, async (topic) => {
      const publishedTalks = await listPublishedTalksForTopic(ctx, {
        topicId: topic._id,
      });

      return {
        count: publishedTalks.length,
        topic,
      };
    });

    const results = topicsWithCounts.filter((item) => item.count > 0);

    results.sort(getTopicComparator(sort as TopicSortOption));

    return results;
  },
  returns: v.array(
    v.object({
      count: v.number(),
      topic: doc('topics'),
    })
  ),
});

export const listTopicsWithTalks = query({
  args: {
    limit: v.optional(v.number()),
    talksPerTopic: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { limit = 100, talksPerTopic = 5 } = args;

    const topics = await listPublishedTopics(ctx, { limit });

    const topicsWithTalks = await asyncMap(topics, async (topic) => {
      const publishedTalks = await listPublishedTalksForTopic(ctx, {
        topicId: topic._id,
      });

      publishedTalks.sort((a, b) => {
        if (a.featured && !b.featured) {
          return -1;
        }
        if (!a.featured && b.featured) {
          return 1;
        }
        return b._creationTime - a._creationTime;
      });

      const limitedTalks = publishedTalks.slice(0, talksPerTopic);
      const talksWithSpeakers = await enrichWithSpeaker(ctx, {
        items: limitedTalks,
      });

      return {
        talkCount: publishedTalks.length,
        talks: talksWithSpeakers,
        topic,
      };
    });

    return topicsWithTalks.filter((item) => item.talkCount > 0);
  },
  returns: v.array(
    v.object({
      talkCount: v.number(),
      talks: v.array(talkWithSpeakerValidator),
      topic: doc('topics'),
    })
  ),
});

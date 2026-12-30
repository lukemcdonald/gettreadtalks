import type { Doc, Id } from '../../_generated/dataModel';
import type { QueryCtx } from '../../_generated/server';
import type { SearchArgs } from '../search/helpers';

import { asyncMap } from 'convex-helpers';
import { getManyFrom } from 'convex-helpers/server/relationships';

import {
  filterTopicsWithPublishedTalks,
  hasPublishedTalkOnTopic,
} from '../../lib/filters';
import { byTitle } from '../../lib/sort';
import { loadUntilFull } from '../../lib/utils';

function publishedTopicsQuery(ctx: QueryCtx) {
  return ctx.db.query('topics').withIndex('by_title');
}

export async function listPublishedTopics(
  ctx: QueryCtx,
  args: { limit?: number }
) {
  const topics = await filterTopicsWithPublishedTalks(ctx, {
    topics: await publishedTopicsQuery(ctx).collect(),
  });

  return topics.slice(0, args.limit);
}

function topicSearchQuery(ctx: QueryCtx, args: { queryText: string }) {
  return ctx.db
    .query('topics')
    .withSearchIndex('search_title', (q) => q.search('title', args.queryText));
}

export async function searchTopics(ctx: QueryCtx, args: SearchArgs) {
  return await topicSearchQuery(ctx, { queryText: args.queryText }).take(
    args.limit
  );
}

export async function searchPublishedTopics(ctx: QueryCtx, args: SearchArgs) {
  return await loadUntilFull(
    topicSearchQuery(ctx, { queryText: args.queryText }),
    ({ _id }) => hasPublishedTalkOnTopic(ctx, { topicId: _id }),
    args.limit
  );
}

export async function enrichTopicsForAdmin(
  ctx: QueryCtx,
  args: { topics: Doc<'topics'>[] }
) {
  return await asyncMap(args.topics, async (topic) => {
    const talksOnTopic = await getManyFrom(
      ctx.db,
      'talksOnTopics',
      'by_topicId',
      topic._id
    );

    return {
      talkCount: talksOnTopic.length,
      topic,
    };
  });
}

/** Distinct topics linked to the given talks, sorted by title. */
export async function listPublishedTopicsForTalks(
  ctx: QueryCtx,
  args: { talkIds: Id<'talks'>[] }
) {
  const joinPages = await Promise.all(
    args.talkIds.map((talkId) =>
      getManyFrom(ctx.db, 'talksOnTopics', 'by_talkId', talkId)
    )
  );
  const topicIds = [...new Set(joinPages.flat().map((join) => join.topicId))];
  const topics = await Promise.all(
    topicIds.map((topicId) => ctx.db.get('topics', topicId))
  );

  return topics
    .filter((topic): topic is Doc<'topics'> => topic !== null)
    .toSorted(byTitle);
}

import { v } from 'convex/values';

import { internalQuery } from '../../../_generated/server';
import { LIST_SEARCH_LIMIT, normalizeSearchQuery } from '../../search/helpers';
import { searchSpeakers } from '../../speakers/helpers';
import { requireAdminForMcp } from '../../users/mcp/helpers';
import { mcpSpeakerMatches, mcpTopicList } from './validators';

const MCP_SPEAKER_LIMIT = 10;

/** Counts how many words of the searched name appear in the speaker's name. */
function getNameMatchCount(name: string, queryText: string) {
  const words = name.toLowerCase().split(' ');

  return queryText
    .toLowerCase()
    .split(' ')
    .filter((word) => words.includes(word)).length;
}

/**
 * Speakers matching a name for the admin MCP tools, including speakers with
 * nothing published, which the public catalog leaves out.
 */
export const searchSpeakersForMcp = internalQuery({
  args: { name: v.string(), userId: v.id('users') },
  handler: async (ctx, args) => {
    await requireAdminForMcp(ctx, { userId: args.userId });
    const queryText = normalizeSearchQuery(args.name);
    const matches = await searchSpeakers(ctx, {
      limit: LIST_SEARCH_LIMIT,
      queryText,
    });
    const speakers = matches.map((speaker) => ({
      name: `${speaker.firstName} ${speaker.lastName}`,
      slug: speaker.slug,
    }));

    // Search lists first-name hits first, so a common first name would push the full match out.
    return {
      speakers: speakers
        .toSorted(
          (left, right) =>
            getNameMatchCount(right.name, queryText) -
            getNameMatchCount(left.name, queryText)
        )
        .slice(0, MCP_SPEAKER_LIMIT),
    };
  },
  returns: mcpSpeakerMatches,
});

/**
 * Every topic for the admin MCP tools, including topics with no talks yet.
 */
export const listTopicsForMcp = internalQuery({
  args: { userId: v.id('users') },
  handler: async (ctx, args) => {
    await requireAdminForMcp(ctx, { userId: args.userId });
    const topics = await ctx.db.query('topics').withIndex('by_title').collect();

    return {
      topics: topics.map((topic) => ({ slug: topic.slug, title: topic.title })),
    };
  },
  returns: mcpTopicList,
});

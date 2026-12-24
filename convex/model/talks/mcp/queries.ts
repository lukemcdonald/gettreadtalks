import { v } from 'convex/values';

import { internalQuery } from '../../../_generated/server';
import { normalizeSearchQuery } from '../../search/helpers';
import { searchSpeakers } from '../../speakers/helpers';
import { requireAdminForMcp } from '../../users/mcp/helpers';
import { mcpSpeakerMatches, mcpTopicList } from './validators';

const MCP_SPEAKER_LIMIT = 10;

/**
 * Speakers matching a name for the admin MCP tools, including speakers with
 * nothing published, which the public catalog leaves out.
 */
export const searchSpeakersForMcp = internalQuery({
  args: { name: v.string(), userId: v.id('users') },
  handler: async (ctx, args) => {
    await requireAdminForMcp(ctx, { userId: args.userId });
    const speakers = await searchSpeakers(ctx, {
      limit: MCP_SPEAKER_LIMIT,
      queryText: normalizeSearchQuery(args.name),
    });

    return {
      speakers: speakers.map((speaker) => ({
        name: `${speaker.firstName} ${speaker.lastName}`,
        slug: speaker.slug,
      })),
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

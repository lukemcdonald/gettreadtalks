import { paginationOptsValidator } from 'convex/server';
import { v } from 'convex/values';

import { internalQuery } from '../../../_generated/server';
import { getSiteUrl } from '../../../lib/siteUrl';
import { statusType } from '../../../lib/validators';
import {
  listUserFavoriteClips,
  listUserFavoriteSpeakers,
  listUserFavoriteTalks,
  listUserFinishedTalks,
} from '../helpers';
import { loadTalkDraftProgress } from './drafts';
import { loadOneTalkGaps, loadTalkGapsPage } from './gaps';
import {
  buildMcpTalk,
  requireAdminForMcp,
  requireTalkDraftRequest,
  requireUserForMcp,
} from './helpers';
import {
  mcpContentGapsArgs,
  mcpFavorites,
  mcpFinishedTalks,
  mcpTalkDraftProgress,
  mcpTalkGaps,
} from './validators';

const MCP_LIST_LIMIT = 100;

/** Refuses a draft request before `create_talk` sends its link anywhere. */
export const checkTalkDraftRequestForMcp = internalQuery({
  args: { mediaUrl: v.string(), userId: v.id('users') },
  handler: async (ctx, args) => {
    await requireTalkDraftRequest(ctx, args);

    return null;
  },
  returns: v.null(),
});

/**
 * A user's favorite talks, speakers, and clips for the user MCP tools.
 */
export const listUserFavoritesForMcp = internalQuery({
  args: { userId: v.id('users') },
  handler: async (ctx, args) => {
    await requireUserForMcp(ctx, { userId: args.userId });
    const params = { limit: MCP_LIST_LIMIT, userId: args.userId };
    const [clips, speakers, talks] = await Promise.all([
      listUserFavoriteClips(ctx, params),
      listUserFavoriteSpeakers(ctx, params),
      listUserFavoriteTalks(ctx, params),
    ]);
    const siteUrl = getSiteUrl();

    return {
      clips: clips.map((clip) => ({
        slug: clip.slug,
        title: clip.title,
        url: `${siteUrl}/clips/${clip.slug}`,
      })),
      speakers: speakers.map((speaker) => ({
        name: `${speaker.firstName} ${speaker.lastName}`,
        slug: speaker.slug,
        url: `${siteUrl}/speakers/${speaker.slug}`,
      })),
      talks: talks.map((row) =>
        buildMcpTalk({ speaker: row.speaker, talk: row })
      ),
    };
  },
  returns: mcpFavorites,
});

/**
 * A user's finished talks, newest first, for the user MCP tools.
 */
export const listUserFinishedTalksForMcp = internalQuery({
  args: { userId: v.id('users') },
  handler: async (ctx, args) => {
    await requireUserForMcp(ctx, { userId: args.userId });
    const rows = await listUserFinishedTalks(ctx, {
      limit: MCP_LIST_LIMIT,
      userId: args.userId,
    });

    return {
      talks: rows.map((row) =>
        buildMcpTalk({ speaker: row.speaker, talk: row })
      ),
    };
  },
  returns: mcpFinishedTalks,
});

/**
 * A draft talk's progress, saved details, and suggestions for the admin MCP
 * tools. `now` comes from the caller, since a query should not read the clock.
 */
export const getTalkDraftForMcp = internalQuery({
  args: { now: v.number(), talk: v.string(), userId: v.id('users') },
  handler: async (ctx, args) => {
    await requireAdminForMcp(ctx, { userId: args.userId });

    return await loadTalkDraftProgress(ctx, {
      now: args.now,
      talk: args.talk,
    });
  },
  returns: mcpTalkDraftProgress,
});

export const getTalkGapsForMcp = internalQuery({
  args: { now: v.number(), talk: v.string(), userId: v.id('users') },
  handler: async (ctx, args) => {
    await requireAdminForMcp(ctx, { userId: args.userId });

    return await loadOneTalkGaps(ctx, { now: args.now, talk: args.talk });
  },
  returns: mcpTalkGaps,
});

export const listTalkGapsForMcp = internalQuery({
  args: {
    missing: mcpContentGapsArgs.missing,
    now: v.number(),
    paginationOpts: paginationOptsValidator,
    status: statusType,
    userId: v.id('users'),
  },
  handler: async (ctx, args) => {
    const { userId, ...delegated } = args;
    await requireAdminForMcp(ctx, { userId });

    return await loadTalkGapsPage(ctx, delegated);
  },
  returns: v.object({
    continueCursor: v.string(),
    isDone: v.boolean(),
    page: v.array(mcpTalkGaps),
  }),
});

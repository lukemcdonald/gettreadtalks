import { ConvexError, v } from 'convex/values';

import { internalMutation } from '../../../_generated/server';
import { loadTalkBySpeakerAndSlug, slugify } from '../../../lib/utils';
import { hasTalkTranscriptSource } from '../../../lib/videoUrl';
import { insertTalkAndStartGeneration } from '../../talks/mutations';
import { loadMcpTalkDraft, updateTalkDraft } from './drafts';
import {
  buildTalkEditUrl,
  loadSpeakerAndTopics,
  requireAdminForMcp,
  requireUserForMcp,
  setUserTalkRowBySlugs,
} from './helpers';
import {
  mcpTalkDraft,
  mcpTalkDraftArgs,
  mcpTalkDraftUpdateArgs,
  mcpTalkFavorited,
  mcpTalkFinished,
} from './validators';

const mcpTalkSlugs = {
  speakerSlug: v.string(),
  talkSlug: v.string(),
  userId: v.id('users'),
};

export const createTalkDraftForMcp = internalMutation({
  args: { ...mcpTalkDraftArgs, userId: v.id('users') },
  handler: async (ctx, args) => {
    await requireAdminForMcp(ctx, { userId: args.userId });

    if (!hasTalkTranscriptSource(args.mediaUrl)) {
      throw new ConvexError(
        'mediaUrl must be a full web address that starts with http:// or https://.'
      );
    }

    const mediaUrl = args.mediaUrl.trim();
    const sameLinkTalk = await ctx.db
      .query('talks')
      .withIndex('by_mediaUrl', (q) => q.eq('mediaUrl', mediaUrl))
      .first();

    if (sameLinkTalk) {
      throw new ConvexError(
        `A talk with this link already exists, so no talk was created. Give the user its edit page: ${buildTalkEditUrl(sameLinkTalk._id)}`
      );
    }

    const { speaker, topics } = await loadSpeakerAndTopics(ctx, {
      refusal: 'No talk was created.',
      speaker: args.speaker,
      topics: args.topics,
    });
    const scripture = args.scripture?.trim() || undefined;
    const title = args.title?.trim() || undefined;
    const slug = slugify(title);
    const sameTitleTalk =
      speaker && slug
        ? await loadTalkBySpeakerAndSlug(ctx, { slug, speakerId: speaker._id })
        : null;

    if (sameTitleTalk) {
      throw new ConvexError(
        `This speaker already has a talk with this title, so no talk was created. Give the user its edit page: ${buildTalkEditUrl(sameTitleTalk._id)}`
      );
    }

    const talkId = await insertTalkAndStartGeneration(ctx, {
      format: args.format,
      mediaUrl,
      scripture,
      speakerId: speaker?._id,
      status: 'draft',
      title,
      topicIds: topics.map((topic) => topic._id),
    });

    return { talk: await loadMcpTalkDraft(ctx, { talkId }) };
  },
  returns: mcpTalkDraft,
});

/**
 * Favorite or unfavorite a talk for the user MCP tools. Repeating a call
 * leaves one favorite or none.
 */
export const setTalkFavoritedForMcp = internalMutation({
  args: { ...mcpTalkSlugs, favorited: v.boolean() },
  handler: async (ctx, args) => {
    const { favorited, ...slugs } = args;
    await requireUserForMcp(ctx, { userId: args.userId });
    const talk = await setUserTalkRowBySlugs(ctx, {
      ...slugs,
      present: favorited,
      table: 'userFavoriteTalks',
    });

    return { favorited, talk };
  },
  returns: mcpTalkFavorited,
});

/**
 * Mark or unmark a talk as finished for the user MCP tools.
 */
export const setTalkFinishedForMcp = internalMutation({
  args: { ...mcpTalkSlugs, finished: v.boolean() },
  handler: async (ctx, args) => {
    const { finished, ...slugs } = args;
    await requireUserForMcp(ctx, { userId: args.userId });
    const talk = await setUserTalkRowBySlugs(ctx, {
      ...slugs,
      present: finished,
      table: 'userFinishedTalks',
    });

    return { finished, talk };
  },
  returns: mcpTalkFinished,
});

/**
 * Save details an admin approved to a draft talk. Never publishes, and never
 * replaces a value the call does not name in `replace`.
 */
export const updateTalkDraftForMcp = internalMutation({
  args: { ...mcpTalkDraftUpdateArgs, userId: v.id('users') },
  handler: async (ctx, args) => {
    const { userId, ...update } = args;
    await requireAdminForMcp(ctx, { userId });

    return { talk: await updateTalkDraft(ctx, update) };
  },
  returns: mcpTalkDraft,
});

import { ConvexError, v } from 'convex/values';

import { internalMutation } from '../../../_generated/server';
import { loadTalkBySpeakerAndSlug, slugify } from '../../../lib/utils';
import { buildTalkEditUrl } from '../../talks/helpers';
import { insertTalkAndStartGeneration } from '../../talks/mutations';
import { loadTalkDraftProgress, updateTalkDraft } from './drafts';
import {
  loadSpeakerAndTopics,
  loadRepeatTalk,
  requireAdminForMcp,
  requireTalkDraftRequest,
  requireUserForMcp,
  setUserTalkRowBySlugs,
} from './helpers';
import {
  mcpTalkDraft,
  mcpTalkDraftArgs,
  mcpTalkDraftProgress,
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
  args: {
    ...mcpTalkDraftArgs,
    mediaId: v.optional(v.string()),
    userId: v.id('users'),
  },
  handler: async (ctx, args) => {
    await requireTalkDraftRequest(ctx, args);

    const { mediaId } = args;
    const mediaUrl = args.mediaUrl.trim();
    const repeatTalk = await loadRepeatTalk(ctx, { mediaId, mediaUrl });

    if (repeatTalk) {
      throw new ConvexError(
        `A talk for this link already exists, so no talk was created. If the user wants a different talk from the same video, they can add it on the site. Otherwise give them its edit page: ${buildTalkEditUrl(repeatTalk._id)}`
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
      mediaId,
      mediaUrl,
      scripture,
      speakerId: speaker?._id,
      status: 'draft',
      title,
      topicIds: topics.map((topic) => topic._id),
    });

    return await loadTalkDraftProgress(ctx, { now: Date.now(), talk: talkId });
  },
  returns: mcpTalkDraftProgress,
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

import { ConvexError, v } from 'convex/values';

import { internalMutation } from '../../../_generated/server';
import { slugify } from '../../../lib/utils';
import {
  hasTalkTranscriptSource,
  normalizeMediaUrl,
} from '../../../lib/videoUrl';
import { insertTalkAndStartGeneration } from '../../talks/mutations';
import { talkFormat } from '../../talks/validators';
import {
  buildTalkEditUrl,
  getTalkByMediaUrl,
  getTalkBySpeakerAndSlug,
  requireAdminForMcp,
  requireUserForMcp,
  resolveSpeakerAndTopics,
  setUserTalkRowBySlugs,
} from './helpers';
import { mcpTalkDraft, mcpTalkFavorited, mcpTalkFinished } from './validators';

const mcpTalkSlugs = {
  speakerSlug: v.string(),
  talkSlug: v.string(),
  userId: v.id('users'),
};

/**
 * Create a draft talk for the account MCP tools from a link and any details
 * the admin gave. Speakers and topics are matched by name or slug.
 */
export const createTalkDraftForMcp = internalMutation({
  args: {
    format: v.optional(talkFormat),
    mediaUrl: v.string(),
    scripture: v.optional(v.string()),
    speaker: v.optional(v.string()),
    title: v.optional(v.string()),
    topics: v.optional(v.array(v.string())),
    userId: v.id('users'),
  },
  handler: async (ctx, args) => {
    await requireAdminForMcp(ctx, { userId: args.userId });

    if (!hasTalkTranscriptSource(args.mediaUrl)) {
      throw new ConvexError(
        'mediaUrl must be a full web address that starts with http:// or https://.'
      );
    }

    const sameLinkTalk = await getTalkByMediaUrl(ctx, {
      mediaUrl: args.mediaUrl,
    });

    if (sameLinkTalk) {
      throw new ConvexError(
        `A talk with this link already exists, so no talk was created. Give the user its edit page: ${buildTalkEditUrl(sameLinkTalk._id)}`
      );
    }

    const { speaker, topics } = await resolveSpeakerAndTopics(ctx, args);
    const mediaUrl = normalizeMediaUrl(args.mediaUrl);
    const scripture = args.scripture?.trim() || undefined;
    const title = args.title?.trim() || undefined;
    const slug = slugify(title);
    const sameTitleTalk =
      speaker && slug
        ? await getTalkBySpeakerAndSlug(ctx, { slug, speakerId: speaker._id })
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

    return {
      talk: {
        editUrl: buildTalkEditUrl(talkId),
        format: args.format ?? null,
        mediaUrl,
        scripture: scripture ?? null,
        speakerName: speaker
          ? `${speaker.firstName} ${speaker.lastName}`
          : null,
        status: 'draft' as const,
        title: title ?? null,
        topics: topics.map((topic) => topic.slug),
      },
    };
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

import type { Id } from './_generated/dataModel';
import type { QueryCtx } from './_generated/server';
import type { Infer } from 'convex/values';

import { getAuthUserId } from '@convex-dev/auth/server';
import { createTool, McpServer } from '@convex-dev/mcp';
import { v } from 'convex/values';

import { components, internal } from './_generated/api';
import { getSiteUrl } from './lib/siteUrl';
import {
  mcpSpeakerMatches,
  mcpTalkDraft,
  mcpTopicList,
} from './model/talks/mcp/validators';
import { talkFormat } from './model/talks/validators';
import {
  mcpFavorites,
  mcpFinishedTalks,
  mcpTalkFavorited,
  mcpTalkFinished,
} from './model/users/mcp/validators';

const tool = createTool<Id<'users'>>();

const talkArgs = {
  speakerSlug: v.string(),
  talkSlug: v.string(),
};

const talkArgsDescription =
  'Takes the speaker and talk slugs from search_talks, get_talk, or a list tool.';

export const mcp = new McpServer<Id<'users'>>(components.mcp, {
  clientMetadataDocumentHosts: ['claude.ai'],
  consentUrl: `${getSiteUrl()}/connect`,
  instructions:
    "Read and change the signed-in user's TREAD Talks favorites and finished talks. Find talks with the public TREAD Talks catalog tools (search_talks, get_talk), then pass their speaker and talk slugs here. Every write is safe to repeat. Admins can also turn a sermon link into a draft talk: find the speaker with find_speakers and topics with list_all_topics, then call create_talk_draft and share the edit link it returns.",
  name: 'tread-talks-account',
  scopes: {
    'favorites:read': 'See your favorite talks, speakers, and clips',
    'favorites:write': 'Add and remove your favorite talks',
    'finished:read': 'See the talks you have finished',
    'finished:write': 'Mark talks as finished or not finished',
    'talks:read': 'Look up speakers and topics for new talks (admins only)',
    'talks:write': 'Create draft talks (admins only)',
  },
  title: 'TREAD Talks account',
  tools: {
    create_talk_draft: tool({
      annotations: { destructiveHint: false, idempotentHint: true },
      args: {
        format: v.optional(talkFormat),
        mediaUrl: v.string(),
        scripture: v.optional(v.string()),
        speakerSlug: v.optional(v.string()),
        title: v.string(),
        topicSlugs: v.optional(v.array(v.string())),
      },
      description:
        'Admins only. Create a draft talk from a sermon link and return its edit link. It is never published. mediaUrl is the video or audio link, and scripture is a reference such as "Matthew 1:18-25". Take speakerSlug from find_speakers and topicSlugs from list_all_topics, and leave out anything you are unsure of. The site drafts the transcript, summary, and study itself. If a talk for this link already exists it is returned unchanged with created: false.',
      handler: async (ctx, args, user): Promise<Infer<typeof mcpTalkDraft>> =>
        await ctx.runMutation(
          internal.model.talks.mcp.mutations.createTalkDraftForMcp,
          { ...args, userId: user.userId }
        ),
      returns: mcpTalkDraft,
      scope: 'talks:write',
    }),
    favorite_talk: tool({
      annotations: { destructiveHint: false, idempotentHint: true },
      args: talkArgs,
      description: `Add a published talk to the user's favorites. ${talkArgsDescription}`,
      handler: async (
        ctx,
        args,
        user
      ): Promise<Infer<typeof mcpTalkFavorited>> =>
        await ctx.runMutation(
          internal.model.users.mcp.mutations.setTalkFavoritedForMcp,
          { ...args, favorited: true, userId: user.userId }
        ),
      returns: mcpTalkFavorited,
      scope: 'favorites:write',
    }),
    find_speakers: tool({
      annotations: { readOnlyHint: true },
      args: { name: v.string() },
      description:
        'Admins only. Find speakers by first or last name (up to 10), including speakers with no published talks. Returns names and the slugs create_talk_draft takes.',
      handler: async (
        ctx,
        args,
        user
      ): Promise<Infer<typeof mcpSpeakerMatches>> =>
        await ctx.runQuery(
          internal.model.talks.mcp.queries.searchSpeakersForMcp,
          { ...args, userId: user.userId }
        ),
      returns: mcpSpeakerMatches,
      scope: 'talks:read',
    }),
    finish_talk: tool({
      annotations: { destructiveHint: false, idempotentHint: true },
      args: talkArgs,
      description: `Mark a published talk as finished for the user. ${talkArgsDescription}`,
      handler: async (
        ctx,
        args,
        user
      ): Promise<Infer<typeof mcpTalkFinished>> =>
        await ctx.runMutation(
          internal.model.users.mcp.mutations.setTalkFinishedForMcp,
          { ...args, finished: true, userId: user.userId }
        ),
      returns: mcpTalkFinished,
      scope: 'finished:write',
    }),
    list_all_topics: tool({
      annotations: { readOnlyHint: true },
      args: {},
      description:
        'Admins only. List every topic, including topics with no talks yet. Returns titles and the slugs create_talk_draft takes.',
      handler: async (ctx, _args, user): Promise<Infer<typeof mcpTopicList>> =>
        await ctx.runQuery(internal.model.talks.mcp.queries.listTopicsForMcp, {
          userId: user.userId,
        }),
      returns: mcpTopicList,
      scope: 'talks:read',
    }),
    list_my_favorites: tool({
      annotations: { readOnlyHint: true },
      args: {},
      description:
        "List the user's favorite talks, speakers, and clips (up to 100 of each) with slugs and gettreadtalks.com URLs.",
      handler: async (ctx, _args, user): Promise<Infer<typeof mcpFavorites>> =>
        await ctx.runQuery(
          internal.model.users.mcp.queries.listUserFavoritesForMcp,
          { userId: user.userId }
        ),
      returns: mcpFavorites,
      scope: 'favorites:read',
    }),
    list_my_finished_talks: tool({
      annotations: { readOnlyHint: true },
      args: {},
      description:
        'List the talks the user has finished, newest first (up to 100), with slugs and gettreadtalks.com URLs.',
      handler: async (
        ctx,
        _args,
        user
      ): Promise<Infer<typeof mcpFinishedTalks>> =>
        await ctx.runQuery(
          internal.model.users.mcp.queries.listUserFinishedTalksForMcp,
          { userId: user.userId }
        ),
      returns: mcpFinishedTalks,
      scope: 'finished:read',
    }),
    unfavorite_talk: tool({
      annotations: { destructiveHint: true, idempotentHint: true },
      args: talkArgs,
      description: `Remove a talk from the user's favorites. ${talkArgsDescription}`,
      handler: async (
        ctx,
        args,
        user
      ): Promise<Infer<typeof mcpTalkFavorited>> =>
        await ctx.runMutation(
          internal.model.users.mcp.mutations.setTalkFavoritedForMcp,
          { ...args, favorited: false, userId: user.userId }
        ),
      returns: mcpTalkFavorited,
      scope: 'favorites:write',
    }),
    unfinish_talk: tool({
      annotations: { destructiveHint: true, idempotentHint: true },
      args: talkArgs,
      description: `Mark a talk as not finished for the user. ${talkArgsDescription}`,
      handler: async (
        ctx,
        args,
        user
      ): Promise<Infer<typeof mcpTalkFinished>> =>
        await ctx.runMutation(
          internal.model.users.mcp.mutations.setTalkFinishedForMcp,
          { ...args, finished: false, userId: user.userId }
        ),
      returns: mcpTalkFinished,
      scope: 'finished:write',
    }),
  },
  version: '1.0.0',
});

// Called by the consent page while the user is signed in.
export const { authorize, findAuthRequest, getAuthRequest } = mcp.api({
  // Action ctx types runQuery without the options argument getAuthUserId
  // accepts but never passes, so the cast is type-only.
  getUserId: (ctx) => getAuthUserId(ctx as Pick<QueryCtx, 'auth' | 'runQuery'>),
});

// Deploy credentials only: `npx convex run mcp:createApiKeyForUser '{"userId":"<users id>"}'`.
export const { createApiKeyForUser } = mcp.internalApi();

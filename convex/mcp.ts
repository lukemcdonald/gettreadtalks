import type { Id } from './_generated/dataModel';
import type { QueryCtx } from './_generated/server';
import type { Infer } from 'convex/values';

import { getAuthUserId } from '@convex-dev/auth/server';
import { createTool, McpServer } from '@convex-dev/mcp';
import { v } from 'convex/values';

import { components, internal } from './_generated/api';
import { getSiteUrl } from './lib/siteUrl';
import { talkFormat } from './model/talks/validators';
import {
  mcpFavorites,
  mcpFinishedTalks,
  mcpTalkDraft,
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
    "Read and change the signed-in user's TREAD Talks favorites and finished talks. Find talks with the public TREAD Talks catalog tools (search_talks, get_talk), then pass their speaker and talk slugs here. Those writes are safe to repeat. TREAD Talks admins can also create a draft talk from a link with create_talk. If an admin asks for a talk and create_talk is not listed, they need to disconnect and reconnect this connector.",
  name: 'tread-talks-account',
  scopes: {
    'favorites:read': 'See your favorite talks, speakers, and clips',
    'favorites:write': 'Add and remove your favorite talks',
    'finished:read': 'See the talks you have finished',
    'finished:write': 'Mark talks as finished or not finished',
    'talks:write': 'Create draft talks (TREAD Talks admins only)',
  },
  title: 'TREAD Talks account',
  tools: {
    create_talk: tool({
      annotations: {
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
      args: {
        format: v.optional(talkFormat),
        mediaUrl: v.string(),
        scripture: v.optional(v.string()),
        speaker: v.optional(v.string()),
        title: v.optional(v.string()),
        topics: v.optional(v.array(v.string())),
      },
      description: [
        'Create a draft talk on TREAD Talks from a link. Admins only. Use it only when the user asks to create or add a talk. It never publishes.',
        'Only mediaUrl is required: the full link to the talk, such as a YouTube video.',
        'Leave out any detail you do not know instead of guessing: title; speaker (full name or slug, and it must already be on TREAD Talks); scripture (the main passage, such as Matthew 1:18-25); format; topics (up to 3 names or slugs that already exist).',
        'An unknown speaker or topic creates nothing and returns the choices.',
        'After it succeeds, give the user editUrl to review and publish the draft. The transcript, summary, and study questions are drafted in the background.',
      ].join(' '),
      handler: async (ctx, args, user): Promise<Infer<typeof mcpTalkDraft>> =>
        await ctx.runMutation(
          internal.model.users.mcp.mutations.createTalkDraftForMcp,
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

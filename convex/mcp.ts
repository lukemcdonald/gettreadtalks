import type { Id } from './_generated/dataModel';
import type { QueryCtx } from './_generated/server';
import type { Infer } from 'convex/values';

import { getAuthUserId } from '@convex-dev/auth/server';
import { createTool, McpServer } from '@convex-dev/mcp';
import { v } from 'convex/values';

import { components, internal } from './_generated/api';
import { getSiteUrl } from './lib/siteUrl';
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
    "Read and change the signed-in user's TREAD Talks favorites and finished talks. Find talks with the public TREAD Talks catalog tools (search_talks, get_talk), then pass their speaker and talk slugs here. Every write is safe to repeat.",
  name: 'tread-talks-account',
  scopes: {
    'favorites:read': 'See your favorite talks, speakers, and clips',
    'favorites:write': 'Add and remove your favorite talks',
    'finished:read': 'See the talks you have finished',
    'finished:write': 'Mark talks as finished or not finished',
  },
  title: 'TREAD Talks account',
  tools: {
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

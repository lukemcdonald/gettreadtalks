import type { Id } from './_generated/dataModel';
import type { QueryCtx } from './_generated/server';
import type { Infer } from 'convex/values';

import { getAuthUserId } from '@convex-dev/auth/server';
import { createTool, McpServer } from '@convex-dev/mcp';
import { v } from 'convex/values';

import { components, internal } from './_generated/api';
import { getSiteUrl } from './lib/siteUrl';
import { mcpTalk } from './model/users/validators';

const tool = createTool<Id<'users'>>();

const talkArgs = {
  speakerSlug: v.string(),
  talkSlug: v.string(),
};

const favoritedResult = v.object({ favorited: v.boolean(), talk: mcpTalk });
const finishedResult = v.object({ finished: v.boolean(), talk: mcpTalk });
const favoritesResult = v.object({
  clips: v.array(
    v.object({ slug: v.string(), title: v.string(), url: v.string() })
  ),
  speakers: v.array(
    v.object({ name: v.string(), slug: v.string(), url: v.string() })
  ),
  talks: v.array(mcpTalk),
});
const finishedTalksResult = v.object({ talks: v.array(mcpTalk) });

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
      ): Promise<Infer<typeof favoritedResult>> =>
        await ctx.runMutation(
          internal.model.users.mutations.setTalkFavoritedForMcp,
          { ...args, favorited: true, userId: user.userId }
        ),
      returns: favoritedResult,
      scope: 'favorites:write',
    }),
    finish_talk: tool({
      annotations: { destructiveHint: false, idempotentHint: true },
      args: talkArgs,
      description: `Mark a published talk as finished for the user. ${talkArgsDescription}`,
      handler: async (ctx, args, user): Promise<Infer<typeof finishedResult>> =>
        await ctx.runMutation(
          internal.model.users.mutations.setTalkFinishedForMcp,
          { ...args, finished: true, userId: user.userId }
        ),
      returns: finishedResult,
      scope: 'finished:write',
    }),
    list_my_favorites: tool({
      annotations: { readOnlyHint: true },
      args: {},
      description:
        "List the user's favorite talks, speakers, and clips (up to 100 of each) with slugs and gettreadtalks.com URLs.",
      handler: async (
        ctx,
        _args,
        user
      ): Promise<Infer<typeof favoritesResult>> =>
        await ctx.runQuery(
          internal.model.users.queries.listUserFavoritesForMcp,
          { userId: user.userId }
        ),
      returns: favoritesResult,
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
      ): Promise<Infer<typeof finishedTalksResult>> =>
        await ctx.runQuery(
          internal.model.users.queries.listUserFinishedTalksForMcp,
          { userId: user.userId }
        ),
      returns: finishedTalksResult,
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
      ): Promise<Infer<typeof favoritedResult>> =>
        await ctx.runMutation(
          internal.model.users.mutations.setTalkFavoritedForMcp,
          { ...args, favorited: false, userId: user.userId }
        ),
      returns: favoritedResult,
      scope: 'favorites:write',
    }),
    unfinish_talk: tool({
      annotations: { destructiveHint: true, idempotentHint: true },
      args: talkArgs,
      description: `Mark a talk as not finished for the user. ${talkArgsDescription}`,
      handler: async (ctx, args, user): Promise<Infer<typeof finishedResult>> =>
        await ctx.runMutation(
          internal.model.users.mutations.setTalkFinishedForMcp,
          { ...args, finished: false, userId: user.userId }
        ),
      returns: finishedResult,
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

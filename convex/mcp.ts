import type { Id } from './_generated/dataModel';
import type { QueryCtx } from './_generated/server';
import type { TalkGaps } from './model/users/mcp/gaps';
import type {
  mcpContentGaps,
  mcpFavorites,
  mcpFinishedTalks,
  mcpTalkDraft,
  mcpTalkDraftProgress,
  mcpTalkFavorited,
  mcpTalkFinished,
} from './model/users/mcp/validators';
import type { PaginationResult } from 'convex/server';
import type { Infer } from 'convex/values';

import { getAuthUserId } from '@convex-dev/auth/server';
import { createTool, McpServer } from '@convex-dev/mcp';

import { components, internal } from './_generated/api';
import { getSiteUrl } from './lib/siteUrl';
import { fetchMediaId } from './model/talks/mediaId';
import { listContentGaps } from './model/users/mcp/gaps';
import { mcpAccountTools } from './model/users/mcp/tools';

const tool = createTool<Id<'users'>>();

export const mcp = new McpServer<Id<'users'>>(components.mcp, {
  clientMetadataDocumentHosts: ['claude.ai'],
  consentUrl: `${getSiteUrl()}/connect`,
  instructions:
    "Search TREAD Talks, a catalog of Christ centered sermons, and read or change the signed-in user's favorites and finished talks. Search and lookup tools need no sign-in, so call them without a token. Sign in only for favorites, finished talks, and admin tools. Find talks with search_talks or get_talk, then pass their speaker and talk slugs to the account tools. Favorite and finished changes are safe to repeat. TREAD Talks admins can also create a draft talk from a link with create_talk, check on it with get_draft_talk, save the details they approve with update_draft_talk, and find talks that still need work with list_content_gaps.",
  name: 'tread-talks',
  scopes: {
    'content:write':
      'Create and edit draft content, and see which talks need work (TREAD Talks admins only)',
    'favorites:read': 'See your favorite talks, speakers, and clips',
    'favorites:write': 'Add and remove your favorite talks',
    'finished:read': 'See the talks you have finished',
    'finished:write': 'Mark talks as finished or not finished',
  },
  // Tokens only work at this address, so changing it signs everyone out.
  siteUrl: getSiteUrl(),
  title: 'TREAD Talks',
  tools: {
    create_talk: tool({
      ...mcpAccountTools.create_talk,
      handler: async (
        ctx,
        args,
        user
      ): Promise<Infer<typeof mcpTalkDraftProgress>> => {
        const { userId } = user;

        await ctx.runQuery(
          internal.model.users.mcp.queries.checkTalkDraftRequestForMcp,
          { mediaUrl: args.mediaUrl, userId }
        );

        const mediaId = await fetchMediaId(args.mediaUrl);

        return await ctx.runMutation(
          internal.model.users.mcp.mutations.createTalkDraftForMcp,
          { ...args, mediaId: mediaId ?? undefined, userId }
        );
      },
    }),
    favorite_talk: tool({
      ...mcpAccountTools.favorite_talk,
      handler: async (
        ctx,
        args,
        user
      ): Promise<Infer<typeof mcpTalkFavorited>> =>
        await ctx.runMutation(
          internal.model.users.mcp.mutations.setTalkFavoritedForMcp,
          { ...args, favorited: true, userId: user.userId }
        ),
    }),
    finish_talk: tool({
      ...mcpAccountTools.finish_talk,
      handler: async (
        ctx,
        args,
        user
      ): Promise<Infer<typeof mcpTalkFinished>> =>
        await ctx.runMutation(
          internal.model.users.mcp.mutations.setTalkFinishedForMcp,
          { ...args, finished: true, userId: user.userId }
        ),
    }),
    get_draft_talk: tool({
      ...mcpAccountTools.get_draft_talk,
      handler: async (
        ctx,
        args,
        user
      ): Promise<Infer<typeof mcpTalkDraftProgress>> =>
        await ctx.runQuery(
          internal.model.users.mcp.queries.getTalkDraftForMcp,
          { ...args, now: Date.now(), userId: user.userId }
        ),
    }),
    list_content_gaps: tool({
      ...mcpAccountTools.list_content_gaps,
      handler: async (
        ctx,
        args,
        user
      ): Promise<Infer<typeof mcpContentGaps>> => {
        const { cursor, missing, status, talk } = args;
        const { userId } = user;
        const now = Date.now();

        if (talk) {
          const gaps: TalkGaps = await ctx.runQuery(
            internal.model.users.mcp.queries.getTalkGapsForMcp,
            { now, talk, userId }
          );

          return { continueCursor: null, notice: null, talks: [gaps] };
        }

        return await listContentGaps(
          async (page): Promise<PaginationResult<TalkGaps>> =>
            await ctx.runQuery(
              internal.model.users.mcp.queries.listTalkGapsForMcp,
              { ...page, missing, now, userId }
            ),
          { cursor, status }
        );
      },
    }),
    list_my_favorites: tool({
      ...mcpAccountTools.list_my_favorites,
      handler: async (ctx, _args, user): Promise<Infer<typeof mcpFavorites>> =>
        await ctx.runQuery(
          internal.model.users.mcp.queries.listUserFavoritesForMcp,
          { userId: user.userId }
        ),
    }),
    list_my_finished_talks: tool({
      ...mcpAccountTools.list_my_finished_talks,
      handler: async (
        ctx,
        _args,
        user
      ): Promise<Infer<typeof mcpFinishedTalks>> =>
        await ctx.runQuery(
          internal.model.users.mcp.queries.listUserFinishedTalksForMcp,
          { userId: user.userId }
        ),
    }),
    unfavorite_talk: tool({
      ...mcpAccountTools.unfavorite_talk,
      handler: async (
        ctx,
        args,
        user
      ): Promise<Infer<typeof mcpTalkFavorited>> =>
        await ctx.runMutation(
          internal.model.users.mcp.mutations.setTalkFavoritedForMcp,
          { ...args, favorited: false, userId: user.userId }
        ),
    }),
    unfinish_talk: tool({
      ...mcpAccountTools.unfinish_talk,
      handler: async (
        ctx,
        args,
        user
      ): Promise<Infer<typeof mcpTalkFinished>> =>
        await ctx.runMutation(
          internal.model.users.mcp.mutations.setTalkFinishedForMcp,
          { ...args, finished: false, userId: user.userId }
        ),
    }),
    update_draft_talk: tool({
      ...mcpAccountTools.update_draft_talk,
      handler: async (ctx, args, user): Promise<Infer<typeof mcpTalkDraft>> =>
        await ctx.runMutation(
          internal.model.users.mcp.mutations.updateTalkDraftForMcp,
          { ...args, userId: user.userId }
        ),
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

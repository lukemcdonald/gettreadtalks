import type { Doc, Id } from '../../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../../_generated/server';
import type { SearchArgs, StatusSearchArgs } from '../search/helpers';
import type { PaginationOptions } from 'convex/server';

import { asyncMap } from 'convex-helpers';
import { getManyFrom } from 'convex-helpers/server/relationships';

import {
  filterClipsWithPublishedTalk,
  isClipTalkPublic,
} from '../../lib/filters';
import { deleteAll, enrichWithSpeaker, loadUntilFull } from '../../lib/utils';
import { searchTitleQuery } from '../search/helpers';

function publishedClipsQuery(ctx: QueryCtx) {
  return ctx.db
    .query('clips')
    .withIndex('by_status_and_publishedAt', (q) => q.eq('status', 'published'))
    .order('desc');
}

export async function listPublishedClips(ctx: QueryCtx) {
  return await filterClipsWithPublishedTalk(ctx, {
    clips: await publishedClipsQuery(ctx).collect(),
  });
}

export async function listPublishedClipsPage(
  ctx: QueryCtx,
  args: { paginationOpts: PaginationOptions }
) {
  const result = await publishedClipsQuery(ctx).paginate(args.paginationOpts);

  return {
    ...result,
    page: await filterClipsWithPublishedTalk(ctx, { clips: result.page }),
  };
}

export async function searchClips(ctx: QueryCtx, args: StatusSearchArgs) {
  return await ctx.db
    .query('clips')
    .withSearchIndex(
      'search_title',
      searchTitleQuery(args.queryText, args.status)
    )
    .take(args.limit);
}

export async function searchPublishedClips(ctx: QueryCtx, args: SearchArgs) {
  return await loadUntilFull(
    ctx.db
      .query('clips')
      .withSearchIndex(
        'search_title',
        searchTitleQuery(args.queryText, 'published')
      ),
    async (clip) => await isClipTalkPublic(ctx, { clip }),
    args.limit
  );
}

export async function enrichClipsForAdmin(
  ctx: QueryCtx,
  args: { clips: Doc<'clips'>[] }
) {
  const clipsWithSpeakers = await enrichWithSpeaker(ctx, {
    items: args.clips,
  });

  return await asyncMap(clipsWithSpeakers, async (clip) => {
    const talk = clip.talkId ? await ctx.db.get('talks', clip.talkId) : null;

    return {
      ...clip,
      talkStatus: talk?.status ?? null,
      talkTitle: talk?.title ?? null,
    };
  });
}

/** Deletes a clip and everyone's favorites of it. */
export async function deleteClipWithRelations(
  ctx: MutationCtx,
  { clipId }: { clipId: Id<'clips'> }
) {
  const favorites = await getManyFrom(
    ctx.db,
    'userFavoriteClips',
    'by_clipId',
    clipId
  );

  await deleteAll(ctx, { items: favorites });
  await ctx.db.delete(clipId);
}

import type { ContentSortOption } from '../../lib/sort';

import { getOneFrom } from 'convex-helpers/server/relationships';
import {
  paginationOptsValidator,
  paginationResultValidator,
} from 'convex/server';
import { v } from 'convex/values';

import { query } from '../../_generated/server';
import {
  filterClipsWithPublishedTalk,
  loadSpeakerIdsBySlugs,
} from '../../lib/filters';
import { getContentComparator } from '../../lib/sort';
import { enrichWithSpeaker, paginateArray } from '../../lib/utils';
import { talkWithSpeakerValidator } from '../../lib/validators/query';
import { doc } from '../../lib/validators/schema';
import { statusFilterType } from '../../lib/validators/shared';
import { canViewContent, loadCurrentUser, requireAdmin } from '../auth/helpers';
import {
  LIST_SEARCH_LIMIT,
  listAllAdmin,
  normalizeSearchQuery,
} from '../search/helpers';
import {
  enrichClipsForAdmin,
  listPublishedClips,
  listPublishedClipsPage,
  searchClips,
  searchPublishedClips,
} from './helpers';

const clipWithSpeakerValidator = doc('clips').extend({
  speaker: doc('speakers').nullable(),
});

const clipPageWithSpeakersValidator = paginationResultValidator(
  clipWithSpeakerValidator
);

const clipAdminPageValidator = paginationResultValidator(
  clipWithSpeakerValidator.extend({
    talkTitle: v.union(v.null(), v.string()),
  })
);

export const listClipSlugs = query({
  args: {},
  handler: async (ctx) => {
    const clips = await listPublishedClips(ctx);

    return clips.map((clip) => ({
      slug: clip.slug,
      updatedAt: clip.updatedAt ?? clip._creationTime,
    }));
  },
  returns: v.array(
    v.object({
      slug: v.string(),
      updatedAt: v.number(),
    })
  ),
});

export const getClip = query({
  args: {
    id: v.id('clips'),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return await ctx.db.get('clips', args.id);
  },
  returns: doc('clips').nullable(),
});

export const getClipBySlug = query({
  args: {
    slug: v.string(),
  },
  // fallow-ignore-next-line complexity
  handler: async (ctx, args) => {
    const clip = await getOneFrom(ctx.db, 'clips', 'by_slug', args.slug);

    if (!clip) {
      return null;
    }

    const user = await loadCurrentUser(ctx);

    if (!canViewContent(user, clip.status)) {
      return null;
    }

    const publishedClips = await filterClipsWithPublishedTalk(ctx, {
      clips: [clip],
    });

    if (publishedClips.length === 0) {
      return null;
    }

    const [speaker, clipTalk] = await Promise.all([
      clip.speakerId ? ctx.db.get('speakers', clip.speakerId) : null,
      clip.talkId ? ctx.db.get('talks', clip.talkId) : null,
    ]);

    // The talk's URL needs its own speaker, which the clip's can differ from.
    const [talk = null] = await enrichWithSpeaker(ctx, {
      items: clipTalk ? [clipTalk] : [],
    });

    return {
      clip,
      speaker,
      talk,
    };
  },
  returns: v.nullable(
    v.object({
      clip: doc('clips'),
      speaker: doc('speakers').nullable(),
      talk: v.nullable(talkWithSpeakerValidator),
    })
  ),
});

const sortType = v.optional(
  v.union(v.literal('alphabetical'), v.literal('oldest'), v.literal('recent'))
);

export const listClips = query({
  args: {
    paginationOpts: paginationOptsValidator,
    search: v.optional(v.string()),
    sort: sortType,
    speakerSlugs: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const { paginationOpts, search, sort = 'recent', speakerSlugs } = args;

    const queryText = normalizeSearchQuery(search ?? '');
    const hasSearch = queryText.length > 0;
    const hasSpeakerFilter = speakerSlugs && speakerSlugs.length > 0;
    const hasFilters = hasSearch || hasSpeakerFilter;
    const needsCustomSort = sort !== 'recent';

    if (!(hasFilters || needsCustomSort)) {
      const clipPages = await listPublishedClipsPage(ctx, { paginationOpts });

      return {
        ...clipPages,
        page: await enrichWithSpeaker(ctx, { items: clipPages.page }),
      };
    }

    let clips = hasSearch
      ? await searchPublishedClips(ctx, {
          limit: LIST_SEARCH_LIMIT,
          queryText,
        })
      : await listPublishedClips(ctx);

    if (hasSpeakerFilter) {
      const speakerIds = await loadSpeakerIdsBySlugs(ctx, { speakerSlugs });

      clips =
        speakerIds.size > 0
          ? clips.filter(
              (clip) => clip.speakerId && speakerIds.has(clip.speakerId)
            )
          : [];
    }

    clips.sort(getContentComparator(sort as ContentSortOption));

    const { continueCursor, isDone, page } = paginateArray(
      clips,
      paginationOpts.cursor,
      paginationOpts.numItems
    );

    return {
      continueCursor,
      isDone,
      page: await enrichWithSpeaker(ctx, { items: page }),
    };
  },
  returns: clipPageWithSpeakersValidator,
});

/** Defaults to published. Pass status='all' for every status. */
export const listAllClips = query({
  args: {
    paginationOpts: paginationOptsValidator,
    search: v.optional(v.string()),
    status: v.optional(statusFilterType),
  },
  handler: async (ctx, args) => {
    const { paginationOpts, search, status = 'published' } = args;

    return await listAllAdmin(ctx, {
      enrich: (page) => enrichClipsForAdmin(ctx, { clips: page }),
      listPage: () =>
        status === 'all'
          ? ctx.db.query('clips').order('desc').paginate(paginationOpts)
          : ctx.db
              .query('clips')
              .withIndex('by_status_and_publishedAt', (q) =>
                q.eq('status', status)
              )
              .order('desc')
              .paginate(paginationOpts),
      paginationOpts,
      search,
      searchItems: (queryText) =>
        searchClips(ctx, {
          limit: LIST_SEARCH_LIMIT,
          queryText,
          status,
        }),
    });
  },
  returns: clipAdminPageValidator,
});

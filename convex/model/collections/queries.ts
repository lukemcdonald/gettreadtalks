import { asyncMap } from 'convex-helpers';
import { getOneFrom } from 'convex-helpers/server/relationships';
import {
  paginationOptsValidator,
  paginationResultValidator,
} from 'convex/server';
import { v } from 'convex/values';

import { query } from '../../_generated/server';
import { enrichWithSpeaker } from '../../lib/utils';
import { talkWithSpeakerValidator } from '../../lib/validators/query';
import { doc, docs } from '../../lib/validators/schema';
import { publishState } from '../../lib/validators/shared';
import { requireAdmin } from '../auth/helpers';
import { adminListArgs } from '../search/helpers';
import { listPublishedTalksForCollection } from '../talks/helpers';
import {
  listCollectionsForAdmin,
  listPublishedCollections,
  listPublishedCollectionsPage,
  loadSpeakersForTalks,
} from './helpers';

const collectionListItemValidator = v.object({
  collection: doc('collections'),
  speakers: docs('speakers'),
  talkCount: v.number(),
});

const collectionPageValidator = paginationResultValidator(
  collectionListItemValidator
);

const collectionAdminPageValidator = paginationResultValidator(
  collectionListItemValidator.extend({
    status: publishState,
  })
);

export const listCollectionSlugs = query({
  args: {},
  handler: async (ctx) => {
    const collections = await listPublishedCollections(ctx);

    return collections.map((collection) => ({
      slug: collection.slug,
      updatedAt: collection.updatedAt ?? collection._creationTime,
    }));
  },
  returns: v.array(
    v.object({
      slug: v.string(),
      updatedAt: v.number(),
    })
  ),
});

export const getCollection = query({
  args: {
    collectionId: v.id('collections'),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return await ctx.db.get('collections', args.collectionId);
  },
  returns: doc('collections').nullable(),
});

export const getCollectionBySlug = query({
  args: {
    limit: v.optional(v.number()),
    slug: v.string(),
  },
  handler: async (ctx, args) => {
    const { limit = 100, slug } = args;

    const collection = await getOneFrom(ctx.db, 'collections', 'by_slug', slug);

    if (!collection) {
      return null;
    }

    const talks = await listPublishedTalksForCollection(ctx, {
      collectionId: collection._id,
      limit,
    });

    if (talks.length === 0) {
      return null;
    }

    talks.sort((a, b) => (a.collectionOrder || 0) - (b.collectionOrder || 0));

    const talksWithSpeakers = await enrichWithSpeaker(ctx, { items: talks });

    return {
      collection,
      talks: talksWithSpeakers,
    };
  },
  returns: v.nullable(
    v.object({
      collection: doc('collections'),
      talks: v.array(talkWithSpeakerValidator),
    })
  ),
});

export const listCollections = query({
  args: {
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const collectionPages = await listPublishedCollectionsPage(ctx, {
      paginationOpts: args.paginationOpts,
    });

    const enrichedPage = await asyncMap(
      collectionPages.page,
      async (collection) => {
        const talks = await listPublishedTalksForCollection(ctx, {
          collectionId: collection._id,
        });

        return {
          collection,
          speakers: await loadSpeakersForTalks(ctx, { talks }),
          talkCount: talks.length,
        };
      }
    );

    return {
      ...collectionPages,
      page: enrichedPage,
    };
  },
  returns: collectionPageValidator,
});

/** Defaults to published. Pass status='all' for every collection. */
export const listAllCollections = query({
  args: adminListArgs,
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return await listCollectionsForAdmin(ctx, {
      paginationOpts: args.paginationOpts,
      search: args.search,
      status: args.status ?? 'published',
    });
  },
  returns: collectionAdminPageValidator,
});

import { api } from '../../_generated/api';
import {
  createConvexTest,
  insertCollection,
  insertSpeaker,
  insertTalk,
  seedVisibilityCatalog,
  signInAs,
  visibilitySlugs,
} from '../../test.setup';

describe('listCollectionSlugs', () => {
  it('omits empty collections and collections with only unpublished talks', async () => {
    const t = createConvexTest();
    await seedVisibilityCatalog(t);

    const collections = await t.query(api.collections.listCollectionSlugs, {});
    const slugs = collections.map((collection) => collection.slug);

    expect(slugs).toEqual([visibilitySlugs.publishedCollection]);
  });
});

describe('getCollectionBySlug', () => {
  it('returns a collection with published talks and hides a collection whose talks are all unpublished', async () => {
    const t = createConvexTest();
    await seedVisibilityCatalog(t);

    const published = await t.query(api.collections.getCollectionBySlug, {
      slug: visibilitySlugs.publishedCollection,
    });
    const unpublishedOnly = await t.query(api.collections.getCollectionBySlug, {
      slug: visibilitySlugs.unpublishedOnlyCollection,
    });

    expect(published?.collection.slug).toBe(
      visibilitySlugs.publishedCollection
    );
    expect(unpublishedOnly).toBeNull();
  });
});

describe('listAllCollections', () => {
  it('counts talks of every status on the admin collection list', async () => {
    const t = createConvexTest();
    const { asUser } = await signInAs(t, {
      email: 'admin@example.test',
      name: 'Admin',
      role: 'admin',
    });

    await t.run(async (ctx) => {
      const speakerId = await insertSpeaker(ctx, {
        slug: 'zebedee-collection-speaker',
      });
      const collectionId = await insertCollection(ctx, {
        slug: 'zebedee-collection-search',
        title: 'Zebedee Collection Search',
      });
      await insertCollection(ctx, {
        slug: 'other-collection-search',
        title: 'Other Collection',
      });
      await insertTalk(ctx, {
        collectionId,
        slug: 'zebedee-published-talk',
        speakerId,
        title: 'Published in Zebedee',
      });
      await insertTalk(ctx, {
        collectionId,
        slug: 'zebedee-unpublished-talk',
        speakerId,
        status: 'draft',
        title: 'Unpublished in Zebedee',
      });
    });

    const result = await asUser.query(api.collections.listAllCollections, {
      paginationOpts: {
        cursor: null,
        numItems: 20,
      },
      search: 'Zebedee',
    });

    expect(result.page).toEqual([
      expect.objectContaining({
        collection: expect.objectContaining({
          slug: 'zebedee-collection-search',
        }),
        status: 'published',
        talkCount: 2,
      }),
    ]);
  });
});

describe('getCollectionBySlug order', () => {
  it('returns the first 100 published talks in collection order', async () => {
    const t = createConvexTest();
    await t.run(async (ctx) => {
      const speakerId = await insertSpeaker(ctx);
      const collectionId = await insertCollection(ctx, { slug: 'long' });

      await insertTalk(ctx, {
        collectionId,
        collectionOrder: 0,
        slug: 'draft-talk',
        speakerId,
        status: 'draft',
      });

      for (let order = 101; order >= 1; order -= 1) {
        // oxlint-disable-next-line no-await-in-loop -- insert in a known order
        await insertTalk(ctx, {
          collectionId,
          collectionOrder: order,
          slug: `talk-${order}`,
          speakerId,
        });
      }
    });

    const result = await t.query(api.collections.getCollectionBySlug, {
      slug: 'long',
    });

    expect(result?.talks.map((talk) => talk.collectionOrder)).toEqual(
      Array.from({ length: 100 }, (_, index) => index + 1)
    );
  });
});

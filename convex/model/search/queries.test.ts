import { api } from '../../_generated/api';
import {
  createConvexTest,
  insertClip,
  insertCollection,
  insertSpeaker,
  insertTalk,
  seedVisibilityCatalog,
  visibilitySlugs,
} from '../../test.setup';

describe('searchSite', () => {
  it('returns published title matches and omits unpublished ones', async () => {
    const t = createConvexTest();
    await seedVisibilityCatalog(t);

    const result = await t.query(api.search.searchSite, {
      query: 'Grace',
    });

    expect(result.talks.map((talk) => talk.slug)).toEqual([
      visibilitySlugs.publishedTalk,
    ]);
    expect(result.talks[0]?.scripture).toBe('Romans 5:1-2');
  });

  it('returns talks that match a speaker name', async () => {
    const t = createConvexTest();
    await seedVisibilityCatalog(t);

    const result = await t.query(api.search.searchSite, {
      query: 'Bunyan',
    });

    expect(result.talks.map((talk) => talk.slug)).toEqual([
      visibilitySlugs.publishedTalk,
    ]);
    expect(result.talks[0]?.speaker?.slug).toBe(
      visibilitySlugs.publishedSpeaker
    );
  });

  it('finds a public collection ranked below many unpublished ones', async () => {
    const t = createConvexTest();
    await t.run(async (ctx) => {
      for (let index = 0; index < 4; index += 1) {
        // oxlint-disable-next-line no-await-in-loop -- insert in a known order
        await insertCollection(ctx, { slug: `empty-${index}`, title: 'Grace' });
      }

      await insertTalk(ctx, {
        collectionId: await insertCollection(ctx, {
          slug: 'public',
          title: 'Grace',
        }),
      });
    });

    const result = await t.query(api.search.searchSite, {
      limit: 1,
      query: 'Grace',
    });

    expect(result.collections.map(({ slug }) => slug)).toEqual(['public']);
  });

  it('clamps a zero limit to one result', async () => {
    const t = createConvexTest();
    await t.run(async (ctx) => {
      const speakerId = await insertSpeaker(ctx);

      await insertTalk(ctx, { slug: 'grace-one', speakerId });
      await insertTalk(ctx, { slug: 'grace-two', speakerId });
      await insertClip(ctx, { slug: 'grace-clip-one', title: 'Grace' });
      await insertClip(ctx, { slug: 'grace-clip-two', title: 'Grace' });
    });

    const result = await t.query(api.search.searchSite, {
      limit: 0,
      query: 'Grace',
    });

    expect(result.clips).toHaveLength(1);
    expect(result.talks).toHaveLength(1);
  });

  it('omits talks whose speaker is gone and fills from later title hits', async () => {
    const t = createConvexTest();
    await t.run(async (ctx) => {
      const speakerId = await insertSpeaker(ctx);
      const ghostSpeakerId = await insertSpeaker(ctx, {
        firstName: 'Ghost',
        lastName: 'Orphan',
        slug: 'ghost-orphan',
      });

      await Promise.all(
        [0, 1, 2].map((index) =>
          insertTalk(ctx, {
            slug: `orphan-fill-hidden-${index}`,
            speakerId: ghostSpeakerId,
            title: 'OrphanFillHidden',
          })
        )
      );

      await insertTalk(ctx, {
        slug: 'orphan-fill-visible',
        speakerId,
        title: 'Also OrphanFillHidden visible',
      });
      await ctx.db.delete(ghostSpeakerId);
    });

    const result = await t.query(api.search.searchSite, {
      limit: 1,
      query: 'OrphanFillHidden',
    });

    expect(result.talks.map((talk) => talk.slug)).toEqual([
      'orphan-fill-visible',
    ]);
    expect(result.talks[0]?.speaker?.slug).toBe('john-bunyan');
  });

  it('pages past clips on unpublished talks to fill the limit', async () => {
    const t = createConvexTest();
    await t.run(async (ctx) => {
      const speakerId = await insertSpeaker(ctx);
      const talkId = await insertTalk(ctx, { speakerId, status: 'draft' });

      await Promise.all(
        [0, 1, 2].map((index) =>
          insertClip(ctx, {
            slug: `clip-fill-hidden-${index}`,
            speakerId,
            talkId,
            title: 'ClipFillHidden',
          })
        )
      );

      await insertClip(ctx, {
        slug: 'clip-fill-visible',
        speakerId,
        title: 'Also ClipFillHidden visible',
      });
    });

    const result = await t.query(api.search.searchSite, {
      limit: 1,
      query: 'ClipFillHidden',
    });

    expect(result.clips.map((clip) => clip.slug)).toEqual([
      'clip-fill-visible',
    ]);
  });

  it('returns published collections, reading past unpublished ones to fill the limit', async () => {
    const t = createConvexTest();
    await t.run(async (ctx) => {
      const speakerId = await insertSpeaker(ctx);

      await insertCollection(ctx, {
        slug: 'collection-empty',
        title: 'CollectionFill',
      });
      const draftCollectionId = await insertCollection(ctx, {
        slug: 'collection-draft',
        title: 'CollectionFill',
      });
      const publishedCollectionId = await insertCollection(ctx, {
        slug: 'collection-published',
        title: 'Also CollectionFill visible',
      });

      await insertTalk(ctx, {
        collectionId: draftCollectionId,
        slug: 'collection-draft-talk',
        speakerId,
        status: 'draft',
      });
      await insertTalk(ctx, {
        collectionId: publishedCollectionId,
        slug: 'collection-published-talk',
        speakerId,
      });
    });

    const result = await t.query(api.search.searchSite, {
      limit: 1,
      query: 'CollectionFill',
    });

    expect(result.collections.map((collection) => collection.slug)).toEqual([
      'collection-published',
    ]);
  });
});

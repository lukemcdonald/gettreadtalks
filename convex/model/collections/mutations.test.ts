import { api } from '../../_generated/api';
import { ErrorCodes } from '../../lib/errors';
import {
  createConvexTest,
  insertCollection,
  insertTalk,
  signInAs,
} from '../../test.setup';

async function seedCollection() {
  const t = createConvexTest();
  const { asUser: asAdmin } = await signInAs(t, {
    email: 'admin@example.test',
    name: 'Admin',
    role: 'admin',
  });
  const collectionId = await t.run(
    async (ctx) =>
      await insertCollection(ctx, {
        description: 'Talks on Romans.',
        url: 'https://example.com',
      })
  );

  async function load() {
    return await t.run(
      async (ctx) => await ctx.db.get('collections', collectionId)
    );
  }

  return { asAdmin, collectionId, load, t };
}

describe('updateCollection', () => {
  it('saves a new title, clears fields sent as null and keeps the rest', async () => {
    const { asAdmin, collectionId, load } = await seedCollection();

    await asAdmin.mutation(api.collections.updateCollection, {
      collectionId,
      description: null,
      title: 'Romans',
    });
    const collection = await load();

    expect(collection).toMatchObject({
      slug: 'romans',
      title: 'Romans',
      url: 'https://example.com',
    });
    expect(collection?.description).toBeUndefined();
  });
});

describe('destroyCollection', () => {
  it('refuses a collection that has several talks', async () => {
    const { asAdmin, collectionId, load, t } = await seedCollection();
    await t.run(async (ctx) => {
      await insertTalk(ctx, { collectionId, slug: 'first' });
      await insertTalk(ctx, { collectionId, slug: 'second' });
    });

    await expect(
      asAdmin.mutation(api.collections.destroyCollection, { collectionId })
    ).rejects.toMatchObject({
      data: {
        errorCode: ErrorCodes.VALIDATION_FAILED,
        message: 'Cannot delete collection: collection has associated talks',
      },
    });
    expect(await load()).not.toBeNull();
  });
});

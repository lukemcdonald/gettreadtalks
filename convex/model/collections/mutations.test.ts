import { describe, expect, it } from 'vitest';

import { api } from '../../_generated/api';
import { createConvexTest, signInAs } from '../../test.setup';
import { insertCollection } from './test.factory';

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

  return { asAdmin, collectionId, load };
}

describe('updateCollection', () => {
  it('clears each optional field sent as null and keeps the rest', async () => {
    const { asAdmin, collectionId, load } = await seedCollection();

    await asAdmin.mutation(api.collections.updateCollection, {
      collectionId,
      description: null,
      url: null,
    });
    const collection = await load();

    expect(collection).toMatchObject({
      slug: 'a-collection',
      title: 'A collection',
    });
    expect(collection?.description).toBeUndefined();
    expect(collection?.url).toBeUndefined();
  });

  it('keeps the fields an update leaves out', async () => {
    const { asAdmin, collectionId, load } = await seedCollection();

    await asAdmin.mutation(api.collections.updateCollection, {
      collectionId,
      title: 'Romans',
    });

    expect(await load()).toMatchObject({
      description: 'Talks on Romans.',
      title: 'Romans',
      url: 'https://example.com',
    });
  });
});

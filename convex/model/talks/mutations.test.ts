import { api } from '../../_generated/api';
import { ErrorCodes } from '../../lib/errors';
import {
  createConvexTest,
  holdScheduledFunctions,
  insertClip,
  insertCollection,
  insertSpeaker,
  insertTalk,
  signInAs,
} from '../../test.setup';

holdScheduledFunctions();

const MEDIA_URL = 'https://www.youtube.com/watch?v=0SVTl4Xa5fY';
const PAST_PUBLISHED_AT = Date.parse('2020-01-15T00:00:00.000Z');
const FUTURE_PUBLISHED_AT = Date.parse('2099-01-01T00:00:00.000Z');

async function seedAdminTalk() {
  const t = createConvexTest();
  const speakerId = await t.run(
    async (ctx) =>
      await insertSpeaker(ctx, {
        firstName: 'John',
        lastName: 'Owen',
        slug: 'john-owen',
      })
  );
  const { asUser: asAdmin } = await signInAs(t, {
    email: 'admin@example.test',
    name: 'Admin',
    role: 'admin',
  });

  return { asAdmin, speakerId, t };
}

describe('createTalk publishedAt', () => {
  it('stores a past publish date', async () => {
    const { asAdmin, speakerId, t } = await seedAdminTalk();
    const talkId = await asAdmin.mutation(api.talks.createTalk, {
      mediaUrl: MEDIA_URL,
      publishedAt: PAST_PUBLISHED_AT,
      speakerId,
      status: 'published',
      title: 'Past Date Talk',
    });
    const talk = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    expect(talk?.publishedAt).toBe(PAST_PUBLISHED_AT);
  });

  it('defaults to now when first publishing without a date', async () => {
    const { asAdmin, speakerId, t } = await seedAdminTalk();
    const before = Date.now();
    const talkId = await asAdmin.mutation(api.talks.createTalk, {
      mediaUrl: MEDIA_URL,
      speakerId,
      status: 'published',
      title: 'Default Date Talk',
    });
    const talk = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    expect(talk?.publishedAt).toBeGreaterThanOrEqual(before);
    expect(talk?.publishedAt).toBeLessThanOrEqual(Date.now());
  });

  it('rejects a future publish date', async () => {
    const { asAdmin, speakerId } = await seedAdminTalk();

    await expect(
      asAdmin.mutation(api.talks.createTalk, {
        mediaUrl: MEDIA_URL,
        publishedAt: FUTURE_PUBLISHED_AT,
        speakerId,
        status: 'published',
        title: 'Future Date Talk',
      })
    ).rejects.toMatchObject({
      data: {
        errorCode: ErrorCodes.VALIDATION_FAILED,
        field: 'publishedAt',
      },
    });
  });
});

describe('updateTalk publishedAt', () => {
  it('moves a published talk to a past date', async () => {
    const { asAdmin, speakerId, t } = await seedAdminTalk();
    const talkId = await asAdmin.mutation(api.talks.createTalk, {
      mediaUrl: MEDIA_URL,
      speakerId,
      status: 'published',
      title: 'Move Date Talk',
    });

    await asAdmin.mutation(api.talks.updateTalk, {
      publishedAt: PAST_PUBLISHED_AT,
      status: 'published',
      talkId,
    });

    const talk = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    expect(talk?.publishedAt).toBe(PAST_PUBLISHED_AT);
  });

  it('rejects a future publish date', async () => {
    const { asAdmin, speakerId } = await seedAdminTalk();
    const talkId = await asAdmin.mutation(api.talks.createTalk, {
      mediaUrl: MEDIA_URL,
      speakerId,
      status: 'published',
      title: 'Future Update Talk',
    });

    await expect(
      asAdmin.mutation(api.talks.updateTalk, {
        publishedAt: FUTURE_PUBLISHED_AT,
        status: 'published',
        talkId,
      })
    ).rejects.toMatchObject({
      data: {
        errorCode: ErrorCodes.VALIDATION_FAILED,
        field: 'publishedAt',
      },
    });
  });

  it('saves a summary with the title and keeps it when a later update omits it', async () => {
    const { asAdmin, speakerId, t } = await seedAdminTalk();
    const talkId = await asAdmin.mutation(api.talks.createTalk, {
      mediaUrl: MEDIA_URL,
      speakerId,
      status: 'published',
      title: 'Original Title',
    });

    await asAdmin.mutation(api.talks.updateTalk, {
      summary: 'Saved with the title.',
      talkId,
      title: 'Updated Title',
    });

    await asAdmin.mutation(api.talks.updateTalk, {
      talkId,
      title: 'Final Title',
    });

    const talk = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    expect(talk?.summary).toBe('Saved with the title.');
    expect(talk?.summaryGenerator).toBe('manual');
    expect(talk?.title).toBe('Final Title');
    expect(talk?.summaryManuallyEditedAt).toEqual(expect.any(Number));
  });
});

describe('talk format', () => {
  it('changes and clears a format', async () => {
    const { asAdmin, speakerId, t } = await seedAdminTalk();
    const talkId = await asAdmin.mutation(api.talks.createTalk, {
      format: 'sermon',
      mediaUrl: MEDIA_URL,
      speakerId,
      title: 'Changeable Format Talk',
    });

    await asAdmin.mutation(api.talks.updateTalk, {
      format: 'debate',
      talkId,
    });

    const changed = await t.run(
      async (ctx) => await ctx.db.get('talks', talkId)
    );

    expect(changed?.format).toBe('debate');

    await asAdmin.mutation(api.talks.updateTalk, {
      format: null,
      talkId,
    });

    const cleared = await t.run(
      async (ctx) => await ctx.db.get('talks', talkId)
    );

    expect(cleared?.format).toBeUndefined();
  });
});

describe('publishTalk', () => {
  async function seedDraftTalk() {
    const seed = await seedAdminTalk();
    const talkId = await seed.t.run(
      async (ctx) =>
        await insertTalk(ctx, { speakerId: seed.speakerId, status: 'draft' })
    );

    async function load() {
      return await seed.t.run(async (ctx) => await ctx.db.get('talks', talkId));
    }

    return { ...seed, load, talkId };
  }

  it('publishes the talk now and leaves its study draft as a draft', async () => {
    const { asAdmin, load, t, talkId } = await seedDraftTalk();
    const studyId = await t.run(
      async (ctx) =>
        await ctx.db.insert('talkFeatures', {
          body: '## Study',
          generatedAt: Date.now(),
          kind: 'study',
          status: 'draft',
          talkId,
          updatedAt: Date.now(),
        })
    );
    const before = Date.now();

    await asAdmin.mutation(api.talks.publishTalk, { talkId });
    const talk = await load();
    const study = await t.run(
      async (ctx) => await ctx.db.get('talkFeatures', studyId)
    );

    expect(talk?.status).toBe('published');
    expect(talk?.publishedAt).toBeGreaterThanOrEqual(before);
    expect(study?.status).toBe('draft');
  });

  it('keeps an existing publish date', async () => {
    const { asAdmin, load, t, talkId } = await seedDraftTalk();

    await t.run(async (ctx) => {
      await ctx.db.patch(talkId, {
        publishedAt: PAST_PUBLISHED_AT,
        status: 'published',
      });
    });
    await asAdmin.mutation(api.talks.publishTalk, { talkId });
    const talk = await load();

    expect(talk?.publishedAt).toBe(PAST_PUBLISHED_AT);
  });

  it('refuses to publish without a title', async () => {
    const { asAdmin, t, talkId } = await seedDraftTalk();

    await t.run(async (ctx) => {
      await ctx.db.patch(talkId, { title: ' ' });
    });

    await expect(
      asAdmin.mutation(api.talks.publishTalk, { talkId })
    ).rejects.toMatchObject({
      data: expect.objectContaining({
        errorCode: ErrorCodes.VALIDATION_FAILED,
        field: 'title',
      }),
    });
  });
});

describe('unpublishTalk', () => {
  it('sets a published talk to draft and keeps its publish date', async () => {
    const { asAdmin, speakerId, t } = await seedAdminTalk();
    const talkId = await t.run(
      async (ctx) =>
        await insertTalk(ctx, {
          publishedAt: PAST_PUBLISHED_AT,
          speakerId,
          status: 'published',
        })
    );

    await asAdmin.mutation(api.talks.unpublishTalk, { talkId });
    const talk = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    expect(talk?.status).toBe('draft');
    expect(talk?.publishedAt).toBe(PAST_PUBLISHED_AT);
  });
});

describe('talk drafts from a media URL', () => {
  async function createUrlOnlyDraft() {
    const seed = await seedAdminTalk();
    const talkId = await seed.asAdmin.mutation(api.talks.createTalk, {
      mediaUrl: MEDIA_URL,
    });

    async function load() {
      return await seed.t.run(async (ctx) => await ctx.db.get('talks', talkId));
    }

    return { ...seed, load, talkId };
  }

  it('creates a draft with only a media URL and no slug', async () => {
    const { load } = await createUrlOnlyDraft();
    const talk = await load();

    expect(talk).toMatchObject({ slug: '', status: 'draft', title: '' });
    expect(talk?.publishedAt).toBeUndefined();
    expect(talk?.speakerId).toBeUndefined();
  });

  it('keeps a slug typed on create over the title', async () => {
    const { asAdmin, t } = await seedAdminTalk();
    const talkId = await asAdmin.mutation(api.talks.createTalk, {
      mediaUrl: MEDIA_URL,
      slug: 'Grace Alone',
      title: 'Sola Gratia',
    });
    const talk = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    expect(talk?.slug).toBe('grace-alone');
  });

  it('sets the slug from the title once the draft gets one', async () => {
    const { asAdmin, load, talkId } = await createUrlOnlyDraft();

    await asAdmin.mutation(api.talks.updateTalk, {
      slug: '',
      talkId,
      title: 'Grace Alone',
    });

    const talk = await load();

    expect(talk?.slug).toBe('grace-alone');
  });

  it('refuses to publish without a speaker', async () => {
    const { asAdmin, talkId } = await createUrlOnlyDraft();

    await asAdmin.mutation(api.talks.updateTalk, {
      talkId,
      title: 'Grace Alone',
    });

    await expect(
      asAdmin.mutation(api.talks.publishTalk, { talkId })
    ).rejects.toMatchObject({
      data: expect.objectContaining({
        errorCode: ErrorCodes.VALIDATION_FAILED,
        field: 'speakerId',
      }),
    });
  });

  it('refuses to publish when the speaker already has a talk with that slug', async () => {
    const { asAdmin, speakerId, t, talkId } = await createUrlOnlyDraft();

    await t.run(
      async (ctx) => await insertTalk(ctx, { slug: 'grace-alone', speakerId })
    );
    await asAdmin.mutation(api.talks.updateTalk, {
      talkId,
      title: 'Grace Alone',
    });
    await asAdmin.mutation(api.talks.updateTalk, { speakerId, talkId });

    await expect(
      asAdmin.mutation(api.talks.publishTalk, { talkId })
    ).rejects.toMatchObject({
      data: expect.objectContaining({ field: 'slug' }),
    });
  });

  it('refuses to create a published talk with only a media URL', async () => {
    const { asAdmin } = await seedAdminTalk();

    await expect(
      asAdmin.mutation(api.talks.createTalk, {
        mediaUrl: MEDIA_URL,
        status: 'published',
      })
    ).rejects.toMatchObject({
      data: expect.objectContaining({ field: 'title' }),
    });
  });

  it('refuses to save a draft as published while it has no speaker', async () => {
    const { asAdmin, talkId } = await createUrlOnlyDraft();

    await expect(
      asAdmin.mutation(api.talks.updateTalk, {
        status: 'published',
        talkId,
        title: 'Grace Alone',
      })
    ).rejects.toMatchObject({
      data: expect.objectContaining({ field: 'speakerId' }),
    });
  });

  it('refuses to clear the title of a published talk', async () => {
    const { asAdmin, speakerId, talkId } = await createUrlOnlyDraft();

    await asAdmin.mutation(api.talks.updateTalk, {
      speakerId,
      talkId,
      title: 'Grace Alone',
    });
    await asAdmin.mutation(api.talks.publishTalk, { talkId });

    await expect(
      asAdmin.mutation(api.talks.updateTalk, { talkId, title: '' })
    ).rejects.toMatchObject({
      data: expect.objectContaining({ field: 'title' }),
    });
  });

  it('clears the speaker of a draft when sent null', async () => {
    const { asAdmin, load, speakerId, talkId } = await createUrlOnlyDraft();

    await asAdmin.mutation(api.talks.updateTalk, { speakerId, talkId });
    await asAdmin.mutation(api.talks.updateTalk, { speakerId: null, talkId });

    const talk = await load();

    expect(talk?.speakerId).toBeUndefined();
  });
});

describe('talk collection', () => {
  async function seedTalkInCollection() {
    const seed = await seedAdminTalk();
    const { collectionId, talkId } = await seed.t.run(async (ctx) => {
      const id = await insertCollection(ctx);

      return {
        collectionId: id,
        talkId: await insertTalk(ctx, {
          collectionId: id,
          collectionOrder: 2,
          speakerId: await insertSpeaker(ctx, { slug: 'thomas-watson' }),
        }),
      };
    });

    async function load() {
      return await seed.t.run(async (ctx) => await ctx.db.get('talks', talkId));
    }

    return { ...seed, collectionId, load, talkId };
  }

  it('leaves the collection when it and its order are null', async () => {
    const { asAdmin, load, talkId } = await seedTalkInCollection();

    await asAdmin.mutation(api.talks.updateTalk, {
      collectionId: null,
      collectionOrder: null,
      talkId,
    });
    const talk = await load();

    expect(talk?.title).toBe('Grace Abounding');
    expect(talk?.collectionId).toBeUndefined();
    expect(talk?.collectionOrder).toBeUndefined();
  });

  it('stays in the collection when an update leaves it out', async () => {
    const { asAdmin, collectionId, load, talkId } =
      await seedTalkInCollection();

    await asAdmin.mutation(api.talks.updateTalk, { talkId, title: 'Grace' });

    expect(await load()).toMatchObject({ collectionId, collectionOrder: 2 });
  });
});

describe('destroyTalk clips', () => {
  it.each([
    { clipStatus: 'published', talkStatus: 'published' },
    { clipStatus: 'draft', talkStatus: 'draft' },
  ] as const)(
    'leaves the clip of a $talkStatus talk $clipStatus with no talk',
    async ({ clipStatus, talkStatus }) => {
      const { asAdmin, speakerId, t } = await seedAdminTalk();
      const { clipId, talkId } = await t.run(async (ctx) => {
        const id = await insertTalk(ctx, { speakerId, status: talkStatus });

        return { clipId: await insertClip(ctx, { talkId: id }), talkId: id };
      });

      await asAdmin.mutation(api.talks.destroyTalk, { talkId });
      const clip = await t.run(
        async (ctx) => await ctx.db.get('clips', clipId)
      );

      expect(clip).toMatchObject({ status: clipStatus });
      expect(clip?.talkId).toBeUndefined();
    }
  );
});

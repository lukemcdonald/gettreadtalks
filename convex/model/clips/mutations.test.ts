import { api } from '../../_generated/api';
import {
  createConvexTest,
  insertClip,
  insertSpeaker,
  insertTalk,
  signInAs,
} from '../../test.setup';

const MEDIA_URL = 'https://www.youtube.com/watch?v=0SVTl4Xa5fY';

async function seedAdmin() {
  const t = createConvexTest();
  const { asUser: asAdmin } = await signInAs(t, {
    email: 'admin@example.test',
    name: 'Admin',
    role: 'admin',
  });

  async function loadClip(clipId: Awaited<ReturnType<typeof insertClip>>) {
    return await t.run(async (ctx) => await ctx.db.get('clips', clipId));
  }

  return { asAdmin, loadClip, t };
}

describe('clip status', () => {
  it('creates a draft when no status is given', async () => {
    const { asAdmin, loadClip } = await seedAdmin();
    const clipId = await asAdmin.mutation(api.clips.createClip, {
      mediaUrl: MEDIA_URL,
      title: 'New clip',
    });
    const clip = await loadClip(clipId);

    expect(clip?.status).toBe('draft');
    expect(clip?.publishedAt).toBeUndefined();
  });

  it('publishes a never-published clip with a publish date of now', async () => {
    const { asAdmin, loadClip, t } = await seedAdmin();
    const clipId = await t.run(
      async (ctx) => await insertClip(ctx, { status: 'draft' })
    );
    const before = Date.now();

    await asAdmin.mutation(api.clips.publishClip, { clipId });
    const clip = await loadClip(clipId);

    expect(clip?.status).toBe('published');
    expect(clip?.publishedAt).toBeGreaterThanOrEqual(before);
  });

  it('refuses to publish a clip without a media URL', async () => {
    const { asAdmin, loadClip, t } = await seedAdmin();
    const clipId = await t.run(
      async (ctx) => await insertClip(ctx, { mediaUrl: ' ', status: 'draft' })
    );

    await expect(
      asAdmin.mutation(api.clips.publishClip, { clipId })
    ).rejects.toThrow('Media URL is required to publish');
    const clip = await loadClip(clipId);

    expect(clip?.status).toBe('draft');
  });

  it('keeps the first publish date across unpublish and publish', async () => {
    const { asAdmin, loadClip, t } = await seedAdmin();
    const clipId = await t.run(
      async (ctx) => await insertClip(ctx, { status: 'draft' })
    );

    await asAdmin.mutation(api.clips.publishClip, { clipId });
    const published = await loadClip(clipId);
    const firstPublishedAt = published?.publishedAt;

    await asAdmin.mutation(api.clips.unpublishClip, { clipId });
    const unpublished = await loadClip(clipId);

    expect(unpublished?.status).toBe('draft');
    expect(unpublished?.publishedAt).toBe(firstPublishedAt);

    await asAdmin.mutation(api.clips.publishClip, { clipId });
    const republished = await loadClip(clipId);

    expect(republished?.publishedAt).toBe(firstPublishedAt);
  });
});

describe('clip drafts from a media URL', () => {
  it('creates a draft with only a media URL and refuses to publish it without a title', async () => {
    const { asAdmin, loadClip } = await seedAdmin();
    const clipId = await asAdmin.mutation(api.clips.createClip, {
      mediaUrl: MEDIA_URL,
    });

    expect(await loadClip(clipId)).toMatchObject({
      slug: '',
      status: 'draft',
      title: '',
    });
    await expect(
      asAdmin.mutation(api.clips.publishClip, { clipId })
    ).rejects.toThrow('Title is required to publish');
  });

  it('refuses to create or save a published clip without a media URL', async () => {
    const { asAdmin } = await seedAdmin();

    await expect(
      asAdmin.mutation(api.clips.createClip, {
        mediaUrl: ' ',
        status: 'published',
        title: 'No Condemnation',
      })
    ).rejects.toThrow('Media URL is required to publish');

    const clipId = await asAdmin.mutation(api.clips.createClip, {
      mediaUrl: MEDIA_URL,
      title: 'No Condemnation',
    });

    await expect(
      asAdmin.mutation(api.clips.updateClip, {
        clipId,
        mediaUrl: '',
        status: 'published',
      })
    ).rejects.toThrow('Media URL is required to publish');
  });
});

describe('updateClip', () => {
  async function seedClip() {
    const seed = await seedAdmin();
    const ids = await seed.t.run(async (ctx) => {
      const speakerId = await insertSpeaker(ctx);
      const talkId = await insertTalk(ctx, { speakerId });
      const clipId = await insertClip(ctx, {
        description: 'A short moment.',
        speakerId,
        talkId,
      });

      return { clipId, speakerId, talkId };
    });

    return { ...seed, ...ids };
  }

  it('clears each optional field sent as null', async () => {
    const { asAdmin, clipId, loadClip } = await seedClip();

    await asAdmin.mutation(api.clips.updateClip, {
      clipId,
      description: null,
      speakerId: null,
      talkId: null,
    });
    const clip = await loadClip(clipId);

    expect(clip?.title).toBe('A clip');
    expect(clip?.description).toBeUndefined();
    expect(clip?.speakerId).toBeUndefined();
    expect(clip?.talkId).toBeUndefined();
  });

  it('keeps the fields an update leaves out', async () => {
    const { asAdmin, clipId, loadClip, speakerId, talkId } = await seedClip();

    await asAdmin.mutation(api.clips.updateClip, { clipId, title: 'Grace' });

    expect(await loadClip(clipId)).toMatchObject({
      description: 'A short moment.',
      speakerId,
      talkId,
      title: 'Grace',
    });
  });
});

describe('updateClip slug', () => {
  it.each([
    { expected: 'imported-slug', name: 'keeps', title: 'A clip' },
    { expected: 'a-new-title', name: 'moves', title: 'A new title' },
  ])(
    '$name the slug when the title is "$title"',
    async ({ expected, title }) => {
      const { asAdmin, loadClip, t } = await seedAdmin();
      const clipId = await t.run(
        async (ctx) =>
          await insertClip(ctx, { slug: 'imported-slug', title: 'A clip' })
      );

      await asAdmin.mutation(api.clips.updateClip, {
        clipId,
        description: 'Edited.',
        title,
      });
      const clip = await loadClip(clipId);

      expect(clip?.slug).toBe(expected);
    }
  );
});

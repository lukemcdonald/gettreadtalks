import { describe, expect, it } from 'vitest';

import { api } from '../../_generated/api';
import { createConvexTest, signInAs } from '../../test.setup';
import { insertClip } from './test.factory';

const MEDIA_URL = 'https://www.youtube.com/watch?v=0SVTl4Xa5fY';
const PUBLISHED_AT = Date.parse('2024-03-01T00:00:00.000Z');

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

  it('stores a legacy status from an old editor as draft', async () => {
    const { asAdmin, loadClip, t } = await seedAdmin();
    const clipId = await t.run(
      async (ctx) => await insertClip(ctx, { publishedAt: PUBLISHED_AT })
    );

    await asAdmin.mutation(api.clips.updateClip, {
      clipId,
      status: 'archived',
    });
    const clip = await loadClip(clipId);

    expect(clip?.status).toBe('draft');
    expect(clip?.publishedAt).toBe(PUBLISHED_AT);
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
});

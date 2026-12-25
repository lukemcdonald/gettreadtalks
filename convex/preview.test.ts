import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api, internal } from './_generated/api';
import { createConvexTest } from './test.setup';

const EMAIL = 'preview-admin@example.com';
const PASSWORD = 'preview-password-123';

describe('preview.seedContent', () => {
  beforeEach(() => {
    vi.stubEnv('SITE_URL', 'https://tread-preview.vercel.app');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('keeps the same featured affiliate links after running twice', async () => {
    const t = createConvexTest();

    await t.mutation(internal.preview.seedContent, {});
    const firstRun = await t.query(
      api.affiliateLinks.listFeaturedAffiliateLinks,
      {}
    );
    await t.mutation(internal.preview.seedContent, {});
    const secondRun = await t.query(
      api.affiliateLinks.listFeaturedAffiliateLinks,
      {}
    );

    expect(firstRun).toHaveLength(2);
    expect(secondRun.map((link) => link._id)).toEqual(
      firstRun.map((link) => link._id)
    );
  });
});

describe('preview.seedPreviewUser', () => {
  beforeEach(() => {
    vi.stubEnv('PREVIEW_USER_EMAIL', EMAIL);
    vi.stubEnv('PREVIEW_USER_PASSWORD', PASSWORD);
    vi.stubEnv('SITE_URL', 'https://tread-preview.vercel.app');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('leaves one admin who can sign in after running twice', async () => {
    const t = createConvexTest().withRequestMetadata({ ip: '203.0.113.1' });

    expect(await t.mutation(internal.preview.seedPreviewUser, {})).toBe(
      'created'
    );
    expect(await t.mutation(internal.preview.seedPreviewUser, {})).toBe(
      'updated'
    );

    const users = await t.run(
      async (ctx) => await ctx.db.query('users').collect()
    );
    const signIn = await t.mutation(api.auth.signInWithEmailPassword, {
      email: EMAIL,
      password: PASSWORD,
    });

    expect(users.map((user) => user.role)).toEqual(['admin']);
    expect(signIn.status).toBe('complete');
  });

  it.each([
    ['a production host', 'https://gettreadtalks.com', /Vercel preview/u],
    ['no SITE_URL', '', /requires SITE_URL/u],
  ])('refuses to seed an admin with %s', async (_label, siteUrl, message) => {
    vi.stubEnv('SITE_URL', siteUrl);
    const t = createConvexTest().withRequestMetadata({ ip: '203.0.113.1' });

    await expect(
      t.mutation(internal.preview.seedPreviewUser, {})
    ).rejects.toThrow(message);

    const users = await t.run(
      async (ctx) => await ctx.db.query('users').collect()
    );

    expect(users).toEqual([]);
  });
});

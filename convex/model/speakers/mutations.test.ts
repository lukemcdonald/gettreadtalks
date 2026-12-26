import { describe, expect, it } from 'vitest';

import { api } from '../../_generated/api';
import { createConvexTest, signInAs } from '../../test.setup';
import { insertSpeaker } from './test.factory';

async function seedSpeaker() {
  const t = createConvexTest();
  const { asUser: asAdmin } = await signInAs(t, {
    email: 'admin@example.test',
    name: 'Admin',
    role: 'admin',
  });
  const speakerId = await t.run(
    async (ctx) =>
      await insertSpeaker(ctx, {
        description: 'Preacher and writer.',
        ministry: 'Bedford Meeting',
        role: 'Pastor',
        websiteUrl: 'https://example.com',
      })
  );

  async function load() {
    return await t.run(async (ctx) => await ctx.db.get('speakers', speakerId));
  }

  return { asAdmin, load, speakerId };
}

describe('updateSpeaker', () => {
  it('clears each optional field sent as null and keeps the rest', async () => {
    const { asAdmin, load, speakerId } = await seedSpeaker();

    await asAdmin.mutation(api.speakers.updateSpeaker, {
      description: null,
      ministry: null,
      role: null,
      speakerId,
      websiteUrl: null,
    });
    const speaker = await load();

    expect(speaker).toMatchObject({
      firstName: 'John',
      lastName: 'Bunyan',
      slug: 'john-bunyan',
    });
    expect(speaker?.description).toBeUndefined();
    expect(speaker?.ministry).toBeUndefined();
    expect(speaker?.role).toBeUndefined();
    expect(speaker?.websiteUrl).toBeUndefined();
  });

  it('keeps the fields an update leaves out', async () => {
    const { asAdmin, load, speakerId } = await seedSpeaker();

    await asAdmin.mutation(api.speakers.updateSpeaker, {
      firstName: 'Jonathan',
      speakerId,
    });

    expect(await load()).toMatchObject({
      description: 'Preacher and writer.',
      firstName: 'Jonathan',
      ministry: 'Bedford Meeting',
      role: 'Pastor',
      websiteUrl: 'https://example.com',
    });
  });
});

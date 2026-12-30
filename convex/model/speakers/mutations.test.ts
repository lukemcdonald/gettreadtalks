import { api } from '../../_generated/api';
import { ErrorCodes } from '../../lib/errors';
import {
  createConvexTest,
  insertClip,
  insertSpeaker,
  insertTalk,
  signInAs,
} from '../../test.setup';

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

  return { asAdmin, load, speakerId, t };
}

describe('createSpeaker', () => {
  it('refuses a name that gives no address', async () => {
    const { asAdmin } = await seedSpeaker();

    await expect(
      asAdmin.mutation(api.speakers.createSpeaker, {
        firstName: '约翰',
        lastName: '卫斯理',
      })
    ).rejects.toMatchObject({
      data: { errorCode: ErrorCodes.VALIDATION_FAILED },
    });
  });
});

describe('updateSpeaker', () => {
  it('saves a new name, clears fields sent as null and keeps the rest', async () => {
    const { asAdmin, load, speakerId } = await seedSpeaker();

    await asAdmin.mutation(api.speakers.updateSpeaker, {
      description: null,
      firstName: 'Jonathan',
      ministry: null,
      role: null,
      speakerId,
    });
    const speaker = await load();

    expect(speaker).toMatchObject({
      firstName: 'Jonathan',
      lastName: 'Bunyan',
      websiteUrl: 'https://example.com',
    });
    expect(speaker?.description).toBeUndefined();
    expect(speaker?.ministry).toBeUndefined();
    expect(speaker?.role).toBeUndefined();
  });
});

describe('destroySpeaker', () => {
  it.each([
    { insert: insertTalk, linked: 'talks' },
    { insert: insertClip, linked: 'clips' },
  ])(
    'refuses a speaker that has several $linked',
    async ({ insert, linked }) => {
      const { asAdmin, load, speakerId, t } = await seedSpeaker();
      await t.run(async (ctx) => {
        await insert(ctx, { slug: 'first', speakerId });
        await insert(ctx, { slug: 'second', speakerId });
      });

      await expect(
        asAdmin.mutation(api.speakers.destroySpeaker, { speakerId })
      ).rejects.toMatchObject({
        data: {
          errorCode: ErrorCodes.VALIDATION_FAILED,
          message: `Cannot delete speaker: speaker has associated ${linked}`,
        },
      });
      expect(await load()).not.toBeNull();
    }
  );
});

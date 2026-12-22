import { describe, expect, it } from 'vitest';

import { components, internal } from '../_generated/api';
import { insertClip } from '../model/clips/test.factory';
import { insertSpeaker } from '../model/speakers/test.factory';
import { insertTalk } from '../model/talks/test.factory';
import { createConvexTest, signInAs } from '../test.setup';

const EMAIL = 'luke@example.test';

async function setup() {
  const t = createConvexTest();
  const { userId } = await signInAs(t, { email: EMAIL, role: 'user' });

  const seeded = await t.run(async (ctx) => {
    const legacy: unknown = await ctx.runMutation(
      components.betterAuth.adapter.create,
      {
        input: {
          data: {
            createdAt: 0,
            email: EMAIL,
            emailVerified: true,
            name: 'Luke',
            role: 'admin',
            updatedAt: 0,
          },
          model: 'user',
        },
      }
    );
    const legacyUserId = String((legacy as { _id: string })._id);
    const speakerId = await insertSpeaker(ctx);
    const sharedTalkId = await insertTalk(ctx, { speakerId });
    const onlyLegacyTalkId = await insertTalk(ctx, { speakerId });

    await ctx.db.insert('userFavoriteTalks', {
      talkId: sharedTalkId,
      userId: legacyUserId,
    });
    await ctx.db.insert('userFavoriteTalks', {
      talkId: onlyLegacyTalkId,
      userId: legacyUserId,
    });
    await ctx.db.insert('userFavoriteTalks', { talkId: sharedTalkId, userId });
    await ctx.db.insert('userFinishedTalks', {
      talkId: sharedTalkId,
      userId: legacyUserId,
    });
    await ctx.db.insert('userFinishedTalks', {
      talkId: sharedTalkId,
      userId: legacyUserId,
    });
    await ctx.db.insert('userFavoriteSpeakers', {
      speakerId,
      userId: legacyUserId,
    });
    const clipId = await insertClip(ctx, { speakerId });
    await ctx.db.insert('userFavoriteClips', {
      clipId,
      userId: legacyUserId,
    });
    await ctx.db.insert('userFavoriteClips', { clipId, userId });

    return { legacyUserId };
  });

  const loadRows = () =>
    t.run(async (ctx) => {
      const favoriteClips = await ctx.db.query('userFavoriteClips').collect();
      const favoriteSpeakers = await ctx.db
        .query('userFavoriteSpeakers')
        .collect();
      const favoriteTalks = await ctx.db.query('userFavoriteTalks').collect();
      const finishedTalks = await ctx.db.query('userFinishedTalks').collect();
      const user = await ctx.db.get('users', userId);

      return {
        favoriteClips: favoriteClips.map((row) => row.userId),
        favoriteSpeakers: favoriteSpeakers.map((row) => row.userId),
        favoriteTalks: favoriteTalks.map((row) => row.userId),
        finishedTalks: finishedTalks.map((row) => row.userId),
        role: user?.role,
      };
    });

  return { ...seeded, loadRows, t, userId };
}

describe('migrations.remapLegacyUser', () => {
  it('reports counts on a dry run and changes nothing', async () => {
    const { legacyUserId, loadRows, t } = await setup();
    const before = await loadRows();

    const report = await t.mutation(
      internal.migrations.remapLegacyUser.remapLegacyUser,
      { dryRun: true, email: EMAIL }
    );

    expect(report).toEqual({
      dryRun: true,
      favoriteClips: { moved: 0, skippedDuplicates: 1 },
      favoriteSpeakers: { moved: 1, skippedDuplicates: 0 },
      favoriteTalks: { moved: 1, skippedDuplicates: 1 },
      finishedTalks: { moved: 1, skippedDuplicates: 1 },
      legacyIsAdmin: true,
    });
    expect(await loadRows()).toEqual(before);
    expect(before.finishedTalks).toEqual([legacyUserId, legacyUserId]);
  });

  it('moves every row and the admin role once, without duplicates', async () => {
    const { loadRows, t, userId } = await setup();
    const run = () =>
      t.mutation(internal.migrations.remapLegacyUser.remapLegacyUser, {
        dryRun: false,
        email: EMAIL,
      });

    await run();
    const second = await run();

    expect(await loadRows()).toEqual({
      favoriteClips: [userId],
      favoriteSpeakers: [userId],
      favoriteTalks: [userId, userId],
      finishedTalks: [userId],
      role: 'admin',
    });
    expect(second.favoriteTalks).toEqual({ moved: 0, skippedDuplicates: 0 });
  });

  it('fails with a clear message for an unknown email', async () => {
    const { t } = await setup();

    await expect(
      t.mutation(internal.migrations.remapLegacyUser.remapLegacyUser, {
        dryRun: false,
        email: 'nobody@example.test',
      })
    ).rejects.toThrow(/No Better Auth user/u);
  });

  it('fails with a clear message before the person has a Convex Auth account', async () => {
    const { t } = await setup();

    await t.run(async (ctx) => {
      await ctx.runMutation(components.betterAuth.adapter.create, {
        input: {
          data: {
            createdAt: 0,
            email: 'legacy-only@example.test',
            emailVerified: true,
            name: 'Legacy',
            updatedAt: 0,
          },
          model: 'user',
        },
      });
    });

    await expect(
      t.mutation(internal.migrations.remapLegacyUser.remapLegacyUser, {
        dryRun: false,
        email: 'legacy-only@example.test',
      })
    ).rejects.toThrow(/No Convex Auth user/u);
  });
});

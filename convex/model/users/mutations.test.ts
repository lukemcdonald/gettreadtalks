import { api, components, internal } from '../../_generated/api';
import { ErrorCodes } from '../../lib/errors';
import {
  createConvexTest,
  insertClip,
  insertSpeaker,
  insertTalk,
  signInAs,
  TEST_PASSWORD,
} from '../../test.setup';

describe('users.deleteUser', () => {
  it('deletes the account, its sign-in, and owned rows', async () => {
    const t = createConvexTest();
    const { asUser, userId } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });
    const talkId = await t.run(async (ctx) => {
      const speakerId = await insertSpeaker(ctx);
      const createdTalkId = await insertTalk(ctx, { speakerId });
      await ctx.db.insert('userFavoriteTalks', {
        talkId: createdTalkId,
        userId,
      });
      await ctx.db.insert('userFinishedTalks', {
        talkId: createdTalkId,
        userId,
      });

      return createdTalkId;
    });

    await asUser.mutation(api.users.deleteUser, { password: TEST_PASSWORD });

    const leftover = await t.run(async (ctx) => ({
      email: await ctx.runQuery(
        components.authEmail.verifiedEmails.getPrimaryEmail,
        { userId }
      ),
      favorite: await ctx.db
        .query('userFavoriteTalks')
        .withIndex('by_userId_and_talkId', (q) => q.eq('userId', userId))
        .first(),
      finished: await ctx.db
        .query('userFinishedTalks')
        .withIndex('by_userId', (q) => q.eq('userId', userId))
        .first(),
      sessions: await ctx.runQuery(components.auth.public.listSessions, {
        userId,
      }),
      talk: await ctx.db.get('talks', talkId),
      user: await ctx.db.get('users', userId),
    }));

    expect(leftover).toMatchObject({
      email: null,
      favorite: null,
      finished: null,
      sessions: [],
      user: null,
    });
    expect(leftover.talk).not.toBe(null);
    expect(await asUser.query(api.users.getCurrentUser, {})).toBe(null);
  });

  it('rejects the wrong password without deleting the user', async () => {
    const t = createConvexTest();
    const { asUser, userId } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });

    expect(
      await asUser.mutation(api.users.deleteUser, {
        password: 'wrong-password',
      })
    ).toEqual({ error: 'INVALID_PASSWORD' });

    const user = await t.run(async (ctx) => await ctx.db.get('users', userId));

    expect(user).not.toBe(null);
  });

  it('rate limits repeated wrong passwords', async () => {
    const t = createConvexTest();
    const { asUser } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });

    const results: unknown[] = [];
    for (let attempt = 0; attempt < 20; attempt += 1) {
      // Sequential on purpose: each attempt must see the previous count.
      // eslint-disable-next-line no-await-in-loop
      const result = await asUser.mutation(api.users.deleteUser, {
        password: 'wrong-password',
      });
      results.push(result);
    }

    expect(results).toContainEqual({ error: 'RATE_LIMITED' });
  });
});

describe('users.getCurrentUser', () => {
  it('returns the primary email and role, or null when signed out', async () => {
    const t = createConvexTest();
    const { asUser, userId } = await signInAs(t, {
      email: 'luke@example.test',
      name: 'Luke',
      role: 'user',
    });

    expect(await asUser.query(api.users.getCurrentUser, {})).toEqual({
      _id: userId,
      email: 'luke@example.test',
      image: undefined,
      name: 'Luke',
      role: 'user',
    });
    expect(await t.query(api.users.getCurrentUser, {})).toBe(null);
  });
});

describe('users.setUserRoleInternal', () => {
  it('promotes a user to admin', async () => {
    const t = createConvexTest();
    const { asUser, userId } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });

    await expect(
      asUser.query(api.topics.listAllTopics, {
        paginationOpts: { cursor: null, numItems: 10 },
      })
    ).rejects.toMatchObject({ data: { errorCode: ErrorCodes.FORBIDDEN } });

    await t.mutation(internal.model.users.mutations.setUserRoleInternal, {
      role: 'admin',
      userId,
    });

    await expect(
      asUser.query(api.topics.listAllTopics, {
        paginationOpts: { cursor: null, numItems: 10 },
      })
    ).resolves.toMatchObject({
      page: [],
    });
  });
});

describe('users.listUserFinishedTalks and favorite speakers', () => {
  it('lists the saved rows, with no speaker for a talk that has none', async () => {
    const t = createConvexTest();
    const { asUser } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });
    const { speakerId, talkId } = await t.run(async (ctx) => ({
      speakerId: await insertSpeaker(ctx),
      talkId: await insertTalk(ctx, {}),
    }));

    await asUser.mutation(api.users.favoriteSpeaker, { speakerId });
    await asUser.mutation(api.users.finishTalk, { talkId });
    const favorites = await asUser.query(api.users.listUserFavorites, {});
    const finished = await asUser.query(api.users.listUserFinishedTalks, {});

    expect(favorites.speakers).toMatchObject([
      { _id: speakerId, slug: 'john-bunyan' },
    ]);
    expect(finished).toMatchObject([{ _id: talkId, speaker: null }]);
  });
});

describe('users.updateUserProfile', () => {
  it('refuses a name of only spaces', async () => {
    const t = createConvexTest();
    const { asUser } = await signInAs(t, {
      email: 'luke@example.test',
      name: 'Luke',
      role: 'user',
    });

    await expect(
      asUser.mutation(api.users.updateUserProfile, { name: '   ' })
    ).rejects.toMatchObject({
      data: { errorCode: ErrorCodes.VALIDATION_FAILED, field: 'name' },
    });
  });
});

describe('limited favorites', () => {
  it('returns the newest one the public can see', async () => {
    const t = createConvexTest();
    const { asUser, userId } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });
    await t.run(async (ctx) => {
      for (const [slug, status] of [
        ['older', 'published'],
        ['newer', 'published'],
        ['newest-draft', 'draft'],
      ] as const) {
        // oxlint-disable-next-line no-await-in-loop -- insert in a known order
        const talkId = await insertTalk(ctx, { slug, status });

        // oxlint-disable-next-line no-await-in-loop -- insert in a known order
        await ctx.db.insert('userFavoriteTalks', { talkId, userId });
      }
    });

    const favorites = await asUser.query(api.users.listUserFavorites, {
      limit: 1,
    });

    expect(favorites.talks.map(({ slug }) => slug)).toEqual(['newer']);
  });
});

describe('published favorites', () => {
  it('rejects an unpublished talk', async () => {
    const t = createConvexTest();
    const { asUser } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });
    const draftTalkId = await t.run(async (ctx) =>
      insertTalk(ctx, {
        speakerId: await insertSpeaker(ctx),
        status: 'draft',
      })
    );

    await expect(
      asUser.mutation(api.users.favoriteTalk, { talkId: draftTalkId })
    ).rejects.toMatchObject({
      data: {
        errorCode: ErrorCodes.NOT_FOUND,
      },
    });
    await expect(
      asUser.mutation(api.users.finishTalk, { talkId: draftTalkId })
    ).rejects.toMatchObject({
      data: {
        errorCode: ErrorCodes.NOT_FOUND,
      },
    });
  });
});

describe('clip favorites', () => {
  async function seedUser() {
    const t = createConvexTest();
    const { asUser } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });

    return { asUser, t };
  }

  it('saves a clip once, lists it, and removes it', async () => {
    const { asUser, t } = await seedUser();
    const clipId = await t.run(async (ctx) => await insertClip(ctx));

    await asUser.mutation(api.users.favoriteClip, { clipId });

    const favorites = await asUser.query(api.users.listUserFavorites, {});

    expect(await asUser.query(api.users.isClipFavorited, { clipId })).toBe(
      true
    );
    expect(favorites.clips).toMatchObject([
      { _id: clipId, slug: 'a-clip', title: 'A clip' },
    ]);
    await expect(
      asUser.mutation(api.users.favoriteClip, { clipId })
    ).rejects.toMatchObject({
      data: { errorCode: ErrorCodes.VALIDATION_FAILED },
    });

    await asUser.mutation(api.users.unfavoriteClip, { clipId });

    expect(await asUser.query(api.users.isClipFavorited, { clipId })).toBe(
      false
    );
  });

  it('rejects a clip the public cannot see', async () => {
    const { asUser, t } = await seedUser();
    const { clipOnDraftTalkId, draftClipId } = await t.run(async (ctx) => ({
      clipOnDraftTalkId: await insertClip(ctx, {
        talkId: await insertTalk(ctx, { status: 'draft' }),
      }),
      draftClipId: await insertClip(ctx, { status: 'draft' }),
    }));

    await expect(
      asUser.mutation(api.users.favoriteClip, { clipId: draftClipId })
    ).rejects.toMatchObject({ data: { errorCode: ErrorCodes.NOT_FOUND } });
    await expect(
      asUser.mutation(api.users.favoriteClip, { clipId: clipOnDraftTalkId })
    ).rejects.toMatchObject({ data: { errorCode: ErrorCodes.NOT_FOUND } });
  });
});

describe('unpublished saved content', () => {
  it('hides unpublished talks and clips from saved lists until republished', async () => {
    const t = createConvexTest();
    const { asUser, userId } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });
    const { clipId, talkId } = await t.run(async (ctx) => ({
      clipId: await insertClip(ctx),
      talkId: await insertTalk(ctx, { speakerId: await insertSpeaker(ctx) }),
    }));
    await asUser.mutation(api.users.favoriteTalk, { talkId });
    await asUser.mutation(api.users.favoriteClip, { clipId });
    await asUser.mutation(api.users.finishTalk, { talkId });
    const setStatus = (status: 'draft' | 'published') =>
      t.run(async (ctx) => {
        await ctx.db.patch('talks', talkId, { status });
        await ctx.db.patch('clips', clipId, { status });
      });
    const loadLists = async () => {
      const favorites = await asUser.query(api.users.listUserFavorites, {});
      const mcpFavorites = await t.query(
        internal.model.users.mcp.queries.listUserFavoritesForMcp,
        { userId }
      );

      const finished = await asUser.query(api.users.listUserFinishedTalks, {});

      return {
        clips: favorites.clips.length,
        finished: finished.length,
        mcpClips: mcpFavorites.clips.length,
        mcpTalks: mcpFavorites.talks.length,
        talks: favorites.talks.length,
      };
    };

    await setStatus('draft');

    expect(await loadLists()).toEqual({
      clips: 0,
      finished: 0,
      mcpClips: 0,
      mcpTalks: 0,
      talks: 0,
    });

    await setStatus('published');

    expect(await loadLists()).toEqual({
      clips: 1,
      finished: 1,
      mcpClips: 1,
      mcpTalks: 1,
      talks: 1,
    });
  });
});

describe('favoriteSpeaker', () => {
  it('rejects a deleted speaker and stores nothing', async () => {
    const t = createConvexTest();
    const { asUser } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });
    const speakerId = await t.run(async (ctx) => {
      const id = await insertSpeaker(ctx);
      await ctx.db.delete('speakers', id);

      return id;
    });

    await expect(
      asUser.mutation(api.users.favoriteSpeaker, { speakerId })
    ).rejects.toMatchObject({
      data: { errorCode: ErrorCodes.NOT_FOUND },
    });
    expect(
      await t.run(
        async (ctx) => await ctx.db.query('userFavoriteSpeakers').collect()
      )
    ).toEqual([]);
  });
});

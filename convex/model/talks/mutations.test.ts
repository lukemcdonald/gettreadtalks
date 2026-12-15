import { describe, expect, it } from 'vitest';

import { api, internal } from '../../_generated/api';
import { ErrorCodes } from '../../lib/errors';
import { createConvexTest, signInAs } from '../../test.setup';
import { insertClip } from '../clips/test.factory';
import { insertSpeaker } from '../speakers/test.factory';
import { insertTopic } from '../topics/test.factory';
import { insertTalk } from './test.factory';
import { talkFormats } from './validators';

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

  it('saves a summary with talk fields in one mutation', async () => {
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

    const talk = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    expect(talk?.summary).toBe('Saved with the title.');
    expect(talk?.title).toBe('Updated Title');
    expect(talk?.summaryManuallyEditedAt).toEqual(expect.any(Number));
  });

  it('leaves the summary unpublished when it is omitted', async () => {
    const { asAdmin, speakerId, t } = await seedAdminTalk();
    const talkId = await asAdmin.mutation(api.talks.createTalk, {
      mediaUrl: MEDIA_URL,
      speakerId,
      status: 'published',
      title: 'Original Title',
    });

    await asAdmin.mutation(api.talks.updateTalk, {
      talkId,
      title: 'Updated Title',
    });

    const talk = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    expect(talk?.summary).toBeUndefined();
    expect(talk?.summaryManuallyEditedAt).toBeUndefined();
    expect(talk?.title).toBe('Updated Title');
  });
});

describe('talk format', () => {
  it('creates a talk with no format', async () => {
    const { asAdmin, speakerId, t } = await seedAdminTalk();
    const talkId = await asAdmin.mutation(api.talks.createTalk, {
      mediaUrl: MEDIA_URL,
      speakerId,
      title: 'Unset Format Talk',
    });
    const talk = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    expect(talk?.format).toBeUndefined();
  });

  it('persists each format', async () => {
    const { asAdmin, speakerId, t } = await seedAdminTalk();
    const talkIds = await Promise.all(
      talkFormats.map((format) =>
        asAdmin.mutation(api.talks.createTalk, {
          format,
          mediaUrl: MEDIA_URL,
          speakerId,
          title: `Format ${format}`,
        })
      )
    );
    const stored = await t.run(
      async (ctx) =>
        await Promise.all(
          talkIds.map(async (talkId) => await ctx.db.get('talks', talkId))
        )
    );

    expect(stored.map((talk) => talk?.format)).toEqual([...talkFormats]);
  });

  it('rejects an unknown format', async () => {
    const { asAdmin, speakerId } = await seedAdminTalk();

    await expect(
      asAdmin.mutation(api.talks.createTalk, {
        format: 'homily' as 'debate',
        mediaUrl: MEDIA_URL,
        speakerId,
        title: 'Unknown Format Talk',
      })
    ).rejects.toThrow();
  });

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
  async function seedBacklogTalk(study?: {
    body: string;
    status: 'draft' | 'published';
  }) {
    const seed = await seedAdminTalk();
    const talkId = await seed.t.run(async (ctx) => {
      const id = await ctx.db.insert('talks', {
        mediaUrl: 'https://example.com/talk.mp3',
        slug: 'publish-me',
        speakerId: seed.speakerId,
        status: 'backlog',
        title: 'Publish Me',
      });

      if (study) {
        await ctx.db.insert('talkFeatures', {
          ...study,
          generatedAt: Date.now(),
          kind: 'study',
          talkId: id,
          updatedAt: Date.now(),
        });
      }

      return id;
    });

    async function load() {
      return await seed.t.run(async (ctx) => ({
        study: await ctx.db
          .query('talkFeatures')
          .withIndex('by_talkId_and_kind', (q) =>
            q.eq('talkId', talkId).eq('kind', 'study')
          )
          .unique(),
        talk: await ctx.db.get('talks', talkId),
      }));
    }

    return { ...seed, load, talkId };
  }

  it('publishes the talk and leaves its study draft as a draft', async () => {
    const { asAdmin, load, talkId } = await seedBacklogTalk({
      body: '## Study',
      status: 'draft',
    });
    const before = Date.now();

    await asAdmin.mutation(api.talks.publishTalk, { talkId });
    const { study, talk } = await load();

    expect(talk?.status).toBe('published');
    expect(talk?.publishedAt).toBeGreaterThanOrEqual(before);
    expect(study?.status).toBe('draft');
  });

  it('publishes a talk with no study and creates none', async () => {
    const { asAdmin, load, talkId } = await seedBacklogTalk();

    await asAdmin.mutation(api.talks.publishTalk, { talkId });
    const { study, talk } = await load();

    expect(talk?.status).toBe('published');
    expect(study).toBeNull();
  });

  it('keeps an existing publish date', async () => {
    const { asAdmin, load, t, talkId } = await seedBacklogTalk();

    await t.run(async (ctx) => {
      await ctx.db.patch(talkId, {
        publishedAt: PAST_PUBLISHED_AT,
        status: 'published',
      });
    });
    await asAdmin.mutation(api.talks.publishTalk, { talkId });
    const { talk } = await load();

    expect(talk?.publishedAt).toBe(PAST_PUBLISHED_AT);
  });

  it('rejects a talk missing its required details', async () => {
    const { asAdmin, t, talkId } = await seedBacklogTalk();

    await t.run(async (ctx) => {
      await ctx.db.patch(talkId, { title: ' ' });
    });

    await expect(
      asAdmin.mutation(api.talks.publishTalk, { talkId })
    ).rejects.toMatchObject({
      data: expect.objectContaining({
        errorCode: ErrorCodes.VALIDATION_FAILED,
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

describe('talk status writes', () => {
  it('creates a draft when no status is given', async () => {
    const { asAdmin, speakerId, t } = await seedAdminTalk();
    const talkId = await asAdmin.mutation(api.talks.createTalk, {
      mediaUrl: MEDIA_URL,
      speakerId,
      title: 'New Draft Talk',
    });
    const talk = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    expect(talk?.status).toBe('draft');
    expect(talk?.publishedAt).toBeUndefined();
  });

  it('stores a legacy status from an old editor as draft', async () => {
    const { asAdmin, speakerId, t } = await seedAdminTalk();
    const talkId = await t.run(
      async (ctx) => await insertTalk(ctx, { speakerId, status: 'draft' })
    );

    await asAdmin.mutation(api.talks.updateTalk, {
      status: 'backlog',
      talkId,
    });
    const talk = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    expect(talk?.status).toBe('draft');
  });
});

describe('dismissTalkDetailSuggestion', () => {
  async function seedSuggestions() {
    const { asAdmin, speakerId, t } = await seedAdminTalk();
    const { talkId, topicIds } = await t.run(async (ctx) => {
      const grace = await insertTopic(ctx, { slug: 'grace', title: 'Grace' });
      const prayer = await insertTopic(ctx, {
        slug: 'prayer',
        title: 'Prayer',
      });
      const id = await insertTalk(ctx, {
        detailSuggestions: {
          format: 'sermon',
          scripture: 'Romans 8',
          status: 'ready',
          topicIds: [grace, prayer],
        },
        speakerId,
      });

      return { talkId: id, topicIds: [grace, prayer] };
    });

    async function loadSuggestions() {
      const talk = await t.run(
        async (ctx) => await ctx.db.get('talks', talkId)
      );

      return talk?.detailSuggestions;
    }

    return { asAdmin, loadSuggestions, speakerId, t, talkId, topicIds };
  }

  it('removes scripture and keeps format and topics', async () => {
    const { asAdmin, loadSuggestions, talkId, topicIds } =
      await seedSuggestions();

    await asAdmin.mutation(api.talks.dismissTalkDetailSuggestion, {
      part: 'scripture',
      talkId,
    });

    expect(await loadSuggestions()).toEqual({
      format: 'sermon',
      status: 'ready',
      topicIds,
    });
  });

  it('removes one topic and keeps the others', async () => {
    const { asAdmin, loadSuggestions, talkId, topicIds } =
      await seedSuggestions();

    await asAdmin.mutation(api.talks.dismissTalkDetailSuggestion, {
      part: topicIds[0],
      talkId,
    });

    const saved = await loadSuggestions();

    expect(saved?.topicIds).toEqual([topicIds[1]]);
  });

  it('rejects a non-admin', async () => {
    const { loadSuggestions, t, talkId } = await seedSuggestions();
    const { asUser: asMember } = await signInAs(t, {
      email: 'member@example.test',
      name: 'Member',
      role: 'user',
    });

    await expect(
      asMember.mutation(api.talks.dismissTalkDetailSuggestion, {
        part: 'format',
        talkId,
      })
    ).rejects.toMatchObject({
      data: { errorCode: ErrorCodes.FORBIDDEN },
    });

    const saved = await loadSuggestions();

    expect(saved?.format).toBe('sermon');
  });

  it('does nothing on a talk with no suggestions', async () => {
    const { asAdmin, speakerId, t } = await seedSuggestions();
    const talkId = await t.run(
      async (ctx) => await insertTalk(ctx, { slug: 'bare', speakerId })
    );

    await asAdmin.mutation(api.talks.dismissTalkDetailSuggestion, {
      part: 'format',
      talkId,
    });

    const talk = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    expect(talk).toMatchObject({ _id: talkId });
    expect(talk?.detailSuggestions).toBeUndefined();
  });
});

describe('migrateLegacyContentStatus', () => {
  it('deletes archived talks and clips, drafts backlog and approved ones, and keeps published ones', async () => {
    const { speakerId, t } = await seedAdminTalk();
    const ids = await t.run(async (ctx) => {
      const archivedTalkId = await insertTalk(ctx, {
        publishedAt: Date.parse('2024-03-01T00:00:00.000Z'),
        slug: 'archived',
        speakerId,
        status: 'archived',
      });

      await ctx.db.insert('talkFeatures', {
        body: '## Study',
        generatedAt: 1,
        kind: 'study',
        status: 'draft',
        talkId: archivedTalkId,
        updatedAt: 1,
      });

      return {
        approvedClipId: await insertClip(ctx, { status: 'approved' }),
        approvedTalkId: await insertTalk(ctx, {
          slug: 'approved',
          speakerId,
          status: 'approved',
        }),
        archivedClipId: await insertClip(ctx, { status: 'archived' }),
        archivedTalkId,
        backlogClipId: await insertClip(ctx, { status: 'backlog' }),
        backlogTalkId: await insertTalk(ctx, {
          publishedAt: Date.parse('2024-04-01T00:00:00.000Z'),
          slug: 'backlog',
          speakerId,
          status: 'backlog',
        }),
        publishedTalkId: await insertTalk(ctx, {
          slug: 'published',
          speakerId,
          status: 'published',
        }),
      };
    });

    const result = await t.mutation(
      internal.talks.migrateLegacyContentStatus,
      {}
    );

    expect(result).toEqual({
      clips: { deleted: 1, drafted: 2 },
      hasMore: false,
      talks: { deleted: 1, drafted: 2 },
    });

    const rows = await t.run(async (ctx) => ({
      approvedClip: await ctx.db.get('clips', ids.approvedClipId),
      approvedTalk: await ctx.db.get('talks', ids.approvedTalkId),
      archivedClip: await ctx.db.get('clips', ids.archivedClipId),
      archivedTalk: await ctx.db.get('talks', ids.archivedTalkId),
      archivedTalkFeatures: await ctx.db
        .query('talkFeatures')
        .withIndex('by_talkId_and_kind', (q) =>
          q.eq('talkId', ids.archivedTalkId)
        )
        .collect(),
      backlogClip: await ctx.db.get('clips', ids.backlogClipId),
      backlogTalk: await ctx.db.get('talks', ids.backlogTalkId),
      publishedTalk: await ctx.db.get('talks', ids.publishedTalkId),
    }));

    expect(rows.archivedTalk).toBeNull();
    expect(rows.archivedTalkFeatures).toEqual([]);
    expect(rows.archivedClip).toBeNull();
    expect(rows.approvedTalk?.status).toBe('draft');
    expect(rows.backlogTalk).toMatchObject({
      publishedAt: Date.parse('2024-04-01T00:00:00.000Z'),
      status: 'draft',
    });
    expect(rows.approvedClip?.status).toBe('draft');
    expect(rows.backlogClip?.status).toBe('draft');
    expect(rows.publishedTalk?.status).toBe('published');

    const secondRun = await t.mutation(
      internal.talks.migrateLegacyContentStatus,
      {}
    );

    expect(secondRun).toEqual({
      clips: { deleted: 0, drafted: 0 },
      hasMore: false,
      talks: { deleted: 0, drafted: 0 },
    });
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
    expect(talk?.speakerId).toBeUndefined();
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

  it('refuses to publish without a title', async () => {
    const { asAdmin, speakerId, talkId } = await createUrlOnlyDraft();

    await asAdmin.mutation(api.talks.updateTalk, { speakerId, talkId });

    await expect(
      asAdmin.mutation(api.talks.publishTalk, { talkId })
    ).rejects.toMatchObject({
      data: expect.objectContaining({
        errorCode: ErrorCodes.VALIDATION_FAILED,
        field: 'title',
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
});

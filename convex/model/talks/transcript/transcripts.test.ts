import type { Id } from '../../../_generated/dataModel';

import { api, internal } from '../../../_generated/api';
import { ErrorCodes } from '../../../lib/errors';
import {
  createConvexTest,
  holdScheduledFunctions,
  seedVisibilityCatalog,
  signInAs,
  visibilitySlugs,
} from '../../../test.setup';

holdScheduledFunctions();

const transcriptSecret = 'PRIVATE_TRANSCRIPT_SENTINEL_volt332';

function summaryDraftArgs(talkId: Id<'talks'>) {
  return {
    generator: 'grok-bot',
    summary: 'A draft summary of grace.',
    talkId,
  };
}

async function seedPublishedTalk() {
  const t = createConvexTest();
  await seedVisibilityCatalog(t);
  const published = await t.query(api.talks.getTalkBySlug, {
    speakerSlug: visibilitySlugs.publishedSpeaker,
    talkSlug: visibilitySlugs.publishedTalk,
  });

  if (!published) {
    throw new Error('expected a published talk');
  }

  const { asUser: asAdmin } = await signInAs(t, {
    email: 'admin@example.test',
    name: 'Admin',
    role: 'admin',
  });

  return {
    asAdmin,
    t,
    talk: published.talk,
  };
}

describe('talk transcript and study draft storage', () => {
  it('replaces an existing transcript and excludes that talk from the missing list', async () => {
    const { asAdmin, t, talk } = await seedPublishedTalk();

    await t.mutation(internal.talks.upsertTalkTranscript, {
      source: 'youtube_captions',
      status: 'done',
      talkId: talk._id,
      text: 'first pass',
    });
    await t.mutation(internal.talks.upsertTalkTranscript, {
      source: 'speaker_audio_stt',
      status: 'done',
      talkId: talk._id,
      text: transcriptSecret,
    });

    const missing = await asAdmin.query(api.talks.listTalksWithoutTranscript, {
      status: 'all',
    });

    const metadata = await asAdmin.query(api.talks.getTalkTranscript, {
      talkId: talk._id,
    });
    const loaded = await asAdmin.query(api.talks.getTalkTranscriptText, {
      talkId: talk._id,
    });

    expect(metadata).toEqual(
      expect.objectContaining({
        source: 'speaker_audio_stt',
        status: 'done',
        talkId: talk._id,
      })
    );
    expect(JSON.stringify(metadata)).not.toContain(transcriptSecret);
    expect(loaded).toEqual({ text: transcriptSecret });
    expect(missing.map((item) => item.slug)).not.toContain(
      visibilitySlugs.publishedTalk
    );
  });

  it('removes every related row when a talk is destroyed', async () => {
    const { asAdmin, t, talk } = await seedPublishedTalk();

    await t.mutation(internal.talks.upsertTalkTranscript, {
      source: 'manual',
      status: 'done',
      talkId: talk._id,
      text: transcriptSecret,
    });
    await t.run(async (ctx) => {
      await ctx.db.insert('talkFeatures', {
        body: '## Main points\n\nA draft study.',
        generatedAt: Date.now(),
        kind: 'study',
        status: 'draft',
        talkId: talk._id,
        updatedAt: Date.now(),
      });
      await ctx.db.insert('talkTranscriptFetches', {
        checkedAt: Date.now(),
        status: 'success',
        talkId: talk._id,
      });
    });
    await asAdmin.mutation(api.users.favoriteTalk, { talkId: talk._id });
    await asAdmin.mutation(api.users.finishTalk, { talkId: talk._id });

    const countRelated = async () =>
      await t.run(async (ctx) => {
        const relations = await Promise.all([
          ctx.db.query('talkFeatures').collect(),
          ctx.db.query('talksOnTopics').collect(),
          ctx.db.query('talkTranscriptFetches').collect(),
          ctx.db.query('talkTranscripts').collect(),
          ctx.db.query('userFavoriteTalks').collect(),
          ctx.db.query('userFinishedTalks').collect(),
        ]);

        return relations.map(
          (rows) => rows.filter((row) => row.talkId === talk._id).length
        );
      });

    expect(await countRelated()).toEqual([1, 1, 1, 1, 1, 1]);

    await asAdmin.mutation(api.talks.destroyTalk, { talkId: talk._id });

    expect(await countRelated()).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('marks a summary edited and refuses a later generated draft', async () => {
    const { asAdmin, t, talk } = await seedPublishedTalk();

    await t.mutation(
      internal.talks.updateGeneratedTalkSummary,
      summaryDraftArgs(talk._id)
    );

    const before = Date.now();
    const editedSummary = 'Edited summary of grace.';

    await asAdmin.mutation(api.talks.updateTalk, {
      summary: editedSummary,
      talkId: talk._id,
    });

    const saved = await asAdmin.query(api.talks.getTalk, {
      id: talk._id,
    });

    expect(saved).toEqual(
      expect.objectContaining({
        summary: editedSummary,
      })
    );
    expect(saved?.summaryManuallyEditedAt).toBeGreaterThanOrEqual(before);

    await expect(
      t.mutation(
        internal.talks.updateGeneratedTalkSummary,
        summaryDraftArgs(talk._id)
      )
    ).rejects.toMatchObject({ data: { statusCode: 409 } });

    const after = await asAdmin.query(api.talks.getTalk, { id: talk._id });

    expect(after?.summary).toBe(editedSummary);
  });

  it('clears failed transcript fetches when the media URL changes', async () => {
    const { asAdmin, t, talk } = await seedPublishedTalk();

    await t.run(async (ctx) => {
      await ctx.db.insert('talkTranscriptFetches', {
        checkedAt: Date.now(),
        errorCode: 'UNSUPPORTED_URL',
        message: 'Unsupported.',
        status: 'failed',
        talkId: talk._id,
      });
    });

    await asAdmin.mutation(api.talks.updateTalk, {
      talkId: talk._id,
      title: 'Renamed talk',
    });

    expect(
      await asAdmin.query(api.talks.getTalkTranscriptFetch, {
        talkId: talk._id,
      })
    ).toMatchObject({ errorCode: 'UNSUPPORTED_URL' });

    await asAdmin.mutation(api.talks.updateTalk, {
      mediaUrl: 'https://example.com/talk.mp3',
      talkId: talk._id,
    });

    expect(
      await asAdmin.query(api.talks.getTalkTranscriptFetch, {
        talkId: talk._id,
      })
    ).toBeNull();
  });

  it('updates a transcript after trim and rejects an empty one', async () => {
    const { asAdmin, t, talk } = await seedPublishedTalk();

    await t.mutation(internal.talks.upsertTalkTranscript, {
      source: 'manual',
      status: 'done',
      talkId: talk._id,
      text: transcriptSecret,
    });

    await asAdmin.mutation(api.talks.updateTalkTranscript, {
      talkId: talk._id,
      text: '  Edited transcript text.  ',
    });

    const loaded = await asAdmin.query(api.talks.getTalkTranscriptText, {
      talkId: talk._id,
    });

    expect(loaded).toEqual({ text: 'Edited transcript text.' });

    await expect(
      asAdmin.mutation(api.talks.updateTalkTranscript, {
        talkId: talk._id,
        text: '   ',
      })
    ).rejects.toMatchObject({
      data: {
        errorCode: ErrorCodes.VALIDATION_FAILED,
      },
    });
  });
});

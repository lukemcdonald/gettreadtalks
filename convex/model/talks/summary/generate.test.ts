import { HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { api, internal } from '../../../_generated/api';
import { ErrorCodes } from '../../../lib/errors';
import { serveAiGateway, serveTranscriptsApi } from '../../../test.msw';
import {
  createConvexTest,
  seedVisibilityCatalog,
  signInAs,
  visibilitySlugs,
} from '../../../test.setup';

const GENERATED_SUMMARY = 'A generated draft summary of the talk.';
const GENERATED_FLAGS = ['Scripture field does not match the sermon.'];

async function seedTalkWithTranscript() {
  const t = createConvexTest();
  await seedVisibilityCatalog(t);
  const published = await t.query(api.talks.getTalkBySlug, {
    speakerSlug: visibilitySlugs.publishedSpeaker,
    talkSlug: visibilitySlugs.publishedTalk,
  });

  expect(published).not.toBeNull();

  if (!published) {
    throw new Error('expected a published talk');
  }

  await t.mutation(internal.talks.upsertTalkTranscript, {
    source: 'youtube_captions',
    status: 'done',
    talkId: published.talk._id,
    text: 'Cleaned transcript for summary generation.',
  });

  const { asUser: asAdmin } = await signInAs(t, {
    email: 'admin@example.test',
    name: 'Admin',
    role: 'admin',
  });
  const { asUser: asMember } = await signInAs(t, {
    email: 'member@example.test',
    name: 'Member',
    role: 'user',
  });

  return {
    asAdmin,
    asMember,
    t,
    talkId: published.talk._id,
  };
}

describe('generateTalkSummary', () => {
  it('fetches a missing transcript before generating', async () => {
    const t = createConvexTest();
    await seedVisibilityCatalog(t);
    const published = await t.query(api.talks.getTalkBySlug, {
      speakerSlug: visibilitySlugs.publishedSpeaker,
      talkSlug: visibilitySlugs.publishedTalk,
    });

    expect(published).not.toBeNull();

    if (!published) {
      throw new Error('expected a published talk');
    }

    const { asUser: asAdmin } = await signInAs(t, {
      email: 'admin@example.test',
      name: 'Admin',
      role: 'admin',
    });
    const talkId = published.talk._id;
    const fetchedTranscript = 'Fetched transcript for summary generation.';

    serveTranscriptsApi(() => HttpResponse.json({ text: fetchedTranscript }));
    serveAiGateway({ summary: { flags: [], summary: GENERATED_SUMMARY } });

    const created = await asAdmin.action(api.talks.generateTalkSummary, {
      talkId,
    });

    expect(created).toEqual({
      flags: [],
      status: 'success',
      summary: GENERATED_SUMMARY,
    });

    const loaded = await asAdmin.query(api.talks.getTalkTranscriptText, {
      talkId,
    });
    const talk = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    expect(loaded?.text).toBe(fetchedTranscript);
    expect(talk?.summary).toBe(GENERATED_SUMMARY);
  });

  it('reuses an in-flight transcript job instead of starting another', async () => {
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
    const talkId = published.talk._id;
    const requests = serveTranscriptsApi(() =>
      HttpResponse.json(
        {
          code: 'PROCESSING',
          jobId: 'job-1',
          retryAfter: new Date(Date.now() + 60 * 60_000).toISOString(),
        },
        { status: 202 }
      )
    );

    const first = await asAdmin.action(api.talks.generateTalkSummary, {
      talkId,
    });
    const second = await asAdmin.action(api.talks.generateTalkSummary, {
      talkId,
    });

    expect(requests).toHaveLength(1);
    expect([first, second]).toEqual([
      expect.objectContaining({
        message: expect.stringContaining('still being generated'),
      }),
      expect.objectContaining({
        message: expect.stringContaining('still being generated'),
      }),
    ]);
    await expect(
      asAdmin.mutation(api.talks.createTalkTranscriptFetch, { talkId })
    ).rejects.toThrow(/still being generated/u);
    expect(requests).toHaveLength(1);
  });

  it('writes the talk summary and refuses to overwrite a manually edited one', async () => {
    const { asAdmin, asMember, t, talkId } = await seedTalkWithTranscript();

    serveAiGateway({
      summary: { flags: GENERATED_FLAGS, summary: GENERATED_SUMMARY },
    });

    await expect(
      t.action(api.talks.generateTalkSummary, { talkId })
    ).rejects.toMatchObject({
      data: {
        errorCode: ErrorCodes.AUTH_REQUIRED,
      },
    });
    await expect(
      asMember.action(api.talks.generateTalkSummary, { talkId })
    ).rejects.toMatchObject({
      data: {
        errorCode: ErrorCodes.FORBIDDEN,
      },
    });

    const created = await asAdmin.action(api.talks.generateTalkSummary, {
      talkId,
    });

    expect(created).toEqual({
      flags: GENERATED_FLAGS,
      status: 'success',
      summary: GENERATED_SUMMARY,
    });

    const generated = await asAdmin.query(api.talks.getTalk, { id: talkId });
    const published = await t.query(api.talks.getTalkBySlug, {
      speakerSlug: visibilitySlugs.publishedSpeaker,
      talkSlug: visibilitySlugs.publishedTalk,
    });

    expect(generated?.summary).toBe(GENERATED_SUMMARY);
    expect(generated?.draftSummary).toBeUndefined();
    expect(generated?.summaryManuallyEditedAt).toBeUndefined();
    expect(published?.summary).toBe(GENERATED_SUMMARY);
    expect(published?.talk).not.toHaveProperty('draftSummary');

    await asAdmin.mutation(api.talks.updateTalkSummary, {
      summary: 'Hand-edited summary.',
      talkId,
    });

    const refused = await asAdmin.action(api.talks.generateTalkSummary, {
      talkId,
    });
    const edited = await asAdmin.query(api.talks.getTalk, {
      id: talkId,
    });

    expect(refused).toEqual({
      errorCode: 'ALREADY_REVIEWED',
      message: 'This summary has already been edited.',
      status: 'failed',
    });
    expect(edited).toEqual(
      expect.objectContaining({
        summary: 'Hand-edited summary.',
      })
    );
    expect(edited?.summaryManuallyEditedAt).toEqual(expect.any(Number));
  });
});

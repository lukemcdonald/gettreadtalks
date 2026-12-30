import type { Id } from '../../_generated/dataModel';
import type { AiGatewayReplies, ConvexTest } from '../../test.setup';

import { api, internal } from '../../_generated/api';
import { ErrorCodes } from '../../lib/errors';
import {
  createConvexTest,
  HttpResponse,
  insertSpeaker,
  insertTalk,
  serveAiGateway,
  serveMediaIdApi,
  serveMinistryPage,
  serveSentry,
  serveTranscriptsApi,
  signInAs,
} from '../../test.setup';
import { TALK_DRAFT_PENDING } from './validators';

const AUDIO_URL = 'https://example.com/talk.mp3';
const FETCHED_TRANSCRIPT = 'Fetched transcript.';
const GENERATED_STUDY = 'Generated study draft.';
const GENERATED_SUMMARY = 'Generated summary draft.';
const YOUTUBE_URL = 'https://www.youtube.com/watch?v=0SVTl4Xa5fY';

const CREDITS_RESET_AT = '2026-12-01T00:00:00.000Z';

const GENERATED_DETAILS = {
  format: 'sermon',
  scripture: 'Romans 8',
  speakerName: '',
  title: 'Suggested Title',
  topics: [],
};

const GATEWAY_REPLIES = {
  details: GENERATED_DETAILS,
  study: GENERATED_STUDY,
  summary: { flags: [], summary: GENERATED_SUMMARY },
} satisfies AiGatewayReplies;

interface ApiReply {
  body: Record<string, unknown>;
  status: number;
}

const NEEDS_CONFIRMATION_REPLY: ApiReply = {
  body: {
    code: 'NEEDS_CONFIRMATION',
    cost: {
      creditsLeft: 100,
      creditsResetAt: CREDITS_RESET_AT,
      durationSeconds: 2520,
      estimatedCredits: 42,
    },
    message: 'Call again with confirm set to true.',
  },
  status: 402,
};

const OVER_BUDGET_REPLY: ApiReply = {
  body: {
    code: 'OVER_BUDGET',
    cost: {
      creditsLeft: 30,
      creditsResetAt: CREDITS_RESET_AT,
      estimatedCredits: 84,
    },
  },
  status: 402,
};

const SUCCESS_REPLY: ApiReply = {
  body: { text: FETCHED_TRANSCRIPT },
  status: 200,
};

function toProcessingReply(): ApiReply {
  return {
    body: {
      code: 'PROCESSING',
      jobId: 'job-1',
      retryAfter: new Date(Date.now() + 15_000).toISOString(),
    },
    status: 202,
  };
}

function replyWith(...replies: ApiReply[]) {
  return serveTranscriptsApi(() => {
    const { body, status } = (replies.length > 1
      ? replies.shift()
      : replies[0]) ?? { body: {}, status: 500 };

    return HttpResponse.json(body, { status });
  });
}

function toRequestBodies(requests: { body: unknown }[]) {
  return requests.map(({ body }) => body);
}

async function loadLatestFetch(t: ConvexTest, talkId: Id<'talks'>) {
  return await t.run(
    async (ctx) =>
      await ctx.db
        .query('talkTranscriptFetches')
        .withIndex('by_talkId', (q) => q.eq('talkId', talkId))
        .order('desc')
        .first()
  );
}

async function seedAdmin() {
  const t = createConvexTest();
  const speakerId = await t.run(async (ctx) => await insertSpeaker(ctx));
  const { asUser: asAdmin } = await signInAs(t, {
    email: 'admin@example.test',
    name: 'Admin',
    role: 'admin',
  });

  return { asAdmin, speakerId, t };
}

async function loadDraft(t: ConvexTest, talkId: Id<'talks'>) {
  return await t.run(async (ctx) => ({
    study: await ctx.db
      .query('talkFeatures')
      .withIndex('by_talkId_and_kind', (q) =>
        q.eq('talkId', talkId).eq('kind', 'study')
      )
      .unique(),
    talk: await ctx.db.get('talks', talkId),
    transcript: await ctx.db
      .query('talkTranscripts')
      .withIndex('by_talkId', (q) => q.eq('talkId', talkId))
      .unique(),
  }));
}

async function withDraftNetwork(
  run: (seed: Awaited<ReturnType<typeof seedAdmin>>) => Promise<void>
) {
  vi.useFakeTimers();
  replyWith(SUCCESS_REPLY);
  serveAiGateway(GATEWAY_REPLIES);
  serveMediaIdApi();

  try {
    await run(await seedAdmin());
  } finally {
    vi.useRealTimers();
  }
}

async function createTalk(
  asAdmin: Awaited<ReturnType<typeof seedAdmin>>['asAdmin'],
  speakerId: Awaited<ReturnType<typeof seedAdmin>>['speakerId'],
  title: string,
  mediaUrl = YOUTUBE_URL
) {
  return await asAdmin.mutation(api.talks.createTalk, {
    mediaUrl,
    speakerId,
    title,
  });
}

describe('auto draft', () => {
  it('drafts any media URL the transcript service accepts', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      const audioId = await createTalk(
        asAdmin,
        speakerId,
        'Audio Talk',
        AUDIO_URL
      );

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const audio = await loadDraft(t, audioId);

      expect(audio.transcript?.text).toBe(FETCHED_TRANSCRIPT);
      expect(audio.talk?.summary).toBe(GENERATED_SUMMARY);
      expect(audio.talk?.draftSummary).toBeUndefined();
      expect(audio.talk?.summaryManuallyEditedAt).toBeUndefined();
      expect(audio.talk?.status).toBe('draft');
      expect(audio.study).toMatchObject({
        body: GENERATED_STUDY,
      });
      expect(audio.study?.manuallyEditedAt).toBeUndefined();
    });
  });

  it('suggests details after the summary and study', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      const gateway = serveAiGateway(GATEWAY_REPLIES);
      const talkId = await createTalk(asAdmin, speakerId, 'Suggested Talk');

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(gateway.map(({ kind }) => kind)).toEqual([
        'summary',
        'study',
        'details',
      ]);
      expect(saved.talk?.detailSuggestions).toMatchObject({
        format: 'sermon',
        scripture: 'Romans 8',
        status: 'ready',
      });
      expect(saved.talk?.format).toBeUndefined();
      expect(saved.talk?.scripture).toBeUndefined();
    });
  });

  it('keeps the notes the AI writes about its summary until an edited summary is saved', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      const flags = ['The scripture field does not match the talk.'];

      serveAiGateway({
        ...GATEWAY_REPLIES,
        summary: { flags, summary: GENERATED_SUMMARY },
      });
      const talkId = await createTalk(asAdmin, speakerId, 'Flagged Talk');

      await t.finishAllScheduledFunctions(vi.runAllTimers);
      const generated = await loadDraft(t, talkId);

      expect(generated.talk?.summaryFlags).toEqual(flags);

      await asAdmin.mutation(api.talks.updateTalk, {
        summary: 'Edited summary.',
        talkId,
      });
      const edited = await loadDraft(t, talkId);

      expect(edited.talk?.summaryFlags).toBeUndefined();
    });
  });

  it('keeps the summary and study when suggesting details fails', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      serveAiGateway({ ...GATEWAY_REPLIES, details: 'error' });
      const talkId = await createTalk(asAdmin, speakerId, 'Failed Details');

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.talk?.summary).toBe(GENERATED_SUMMARY);
      expect(saved.study?.body).toBe(GENERATED_STUDY);
      expect(saved.talk?.detailSuggestions?.status).toBe('failed');
    });
  });

  it('does not overwrite an existing transcript, summary, or study', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      replyWith({ body: { text: 'Replacement transcript.' }, status: 200 });
      serveAiGateway({
        ...GATEWAY_REPLIES,
        study: 'Replacement study.',
        summary: { flags: [], summary: 'Replacement summary.' },
      });
      const talkId = await createTalk(asAdmin, speakerId, 'Existing Talk');

      await t.run(async (ctx) => {
        await ctx.db.patch(talkId, { summary: 'Hand-written summary.' });
        await ctx.db.insert('talkTranscripts', {
          source: 'manual',
          status: 'done',
          talkId,
          text: 'Hand-written transcript.',
        });
        await ctx.db.insert('talkFeatures', {
          body: 'Hand-written study.',
          generatedAt: Date.now(),
          kind: 'study',
          talkId,
          updatedAt: Date.now(),
        });
      });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.transcript?.text).toBe('Hand-written transcript.');
      expect(saved.talk?.summary).toBe('Hand-written summary.');
      expect(saved.study?.body).toBe('Hand-written study.');
    });
  });

  it('resumes a still-processing transcript with its job reference', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      const requests = serveTranscriptsApi((body) => {
        const { jobId } = body as { jobId?: string };

        return jobId
          ? HttpResponse.json(SUCCESS_REPLY.body)
          : HttpResponse.json(toProcessingReply().body, { status: 202 });
      });
      const talkId = await createTalk(asAdmin, speakerId, 'Long Talk');

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(toRequestBodies(requests)).toEqual([
        { url: YOUTUBE_URL },
        { jobId: 'job-1', url: YOUTUBE_URL },
      ]);
      expect(saved.transcript?.text).toBe(FETCHED_TRANSCRIPT);
      expect(saved.talk?.summary).toBe(GENERATED_SUMMARY);
    });
  });

  it('records that a transcript came from the publisher page', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      const pageUrl =
        'https://www.gty.org/sermons/80-413/the-believers-ambition';
      const words = Array.from({ length: 320 }, () => 'grace').join(' ');

      serveMinistryPage(
        pageUrl,
        () =>
          new HttpResponse(
            `<div class="expand--content hide"><p>${words}</p></div>`
          )
      );
      const talkId = await createTalk(
        asAdmin,
        speakerId,
        'Published Transcript',
        pageUrl
      );

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.transcript?.source).toBe('speaker_published');
    });
  });

  it('stops when the transcript fetch fails', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      replyWith({ body: { code: 'NO_TRANSCRIPT' }, status: 404 });
      const talkId = await createTalk(asAdmin, speakerId, 'No Captions');

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.transcript).toBeNull();
      expect(saved.talk?.summary).toBeUndefined();
      expect(saved.study).toBeNull();
    });
  });

  it('drafts the study when summary generation fails', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      const reports = serveSentry();
      serveAiGateway({ ...GATEWAY_REPLIES, summary: 'error' });
      const talkId = await createTalk(asAdmin, speakerId, 'Summary Failed');

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.talk?.summary).toBeUndefined();
      expect(saved.study).toMatchObject({
        body: GENERATED_STUDY,
      });
      expect(reports).toHaveLength(1);
      expect(reports[0]).toContain('Failed to draft talk summary: ');
    });
  });

  it('writes a summary over leftover text that was never saved', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      const talkId = await createTalk(asAdmin, speakerId, 'Leftover Summary');

      await t.run(async (ctx) => {
        await ctx.db.patch('talks', talkId, { draftSummary: 'Never saved.' });
      });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.talk?.summary).toBe(GENERATED_SUMMARY);
      expect(saved.talk?.draftSummary).toBeUndefined();
    });
  });

  it('keeps a summary and study the admin saves while they are being drafted', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      const talkId = await createTalk(asAdmin, speakerId, 'Edited Mid-Draft');

      serveAiGateway({
        ...GATEWAY_REPLIES,
        study: async () => {
          await asAdmin.mutation(api.talkFeatures.updateTalkFeature, {
            body: 'Hand-written study.',
            kind: 'study',
            talkId,
          });

          return GENERATED_STUDY;
        },
        summary: async () => {
          await asAdmin.mutation(api.talks.updateTalk, {
            summary: 'Hand-written summary.',
            talkId,
          });

          return GATEWAY_REPLIES.summary;
        },
      });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.talk?.summary).toBe('Hand-written summary.');
      expect(saved.talk?.draftSummary).toBeUndefined();
      expect(saved.study?.body).toBe('Hand-written study.');
      expect(saved.talk?.draftStudy).toBeUndefined();
    });
  });

  it('leaves nothing generating when the admin saves a summary just before its marker', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      const talkId = await createTalk(asAdmin, speakerId, 'Saved First');

      serveAiGateway({
        ...GATEWAY_REPLIES,
        summary: async () => {
          await asAdmin.mutation(api.talks.updateTalk, {
            summary: 'Hand-written summary.',
            talkId,
          });
          // Saving clears the marker, so write it again to get the order under test.
          await t.mutation(internal.talks.setTalkDraftStep, {
            step: 'summary',
            talkId,
            value: TALK_DRAFT_PENDING,
          });

          return GATEWAY_REPLIES.summary;
        },
      });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.talk?.summary).toBe('Hand-written summary.');
      expect(saved.talk?.draftSummary).toBeUndefined();
    });
  });

  it('clears a stored failure when that step is saved or skipped', async () => {
    const { asAdmin, speakerId, t } = await seedAdmin();
    const talkId = await t.run(async (ctx) => {
      const id = await insertTalk(ctx, {
        speakerId,
        status: 'draft',
        summary: 'Kept summary.',
      });

      await ctx.db.patch(id, {
        draftStudy: 'Study failed.',
        draftSummary: 'Summary failed.',
      });
      await ctx.db.insert('talkFeatures', {
        body: 'Kept study.',
        generatedAt: Date.now(),
        kind: 'study',
        talkId: id,
        updatedAt: Date.now(),
      });

      return id;
    });

    await asAdmin.mutation(api.talks.updateTalk, {
      summary: 'Saved summary.',
      talkId,
    });
    await asAdmin.mutation(api.talkFeatures.updateTalkFeature, {
      body: 'Saved study.',
      kind: 'study',
      talkId,
    });

    const saved = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    expect(saved?.summary).toBe('Saved summary.');
    expect(saved?.draftSummary).toBeUndefined();
    expect(saved?.draftStudy).toBeUndefined();

    await t.run(async (ctx) => {
      await ctx.db.patch(talkId, {
        draftStudy: 'Study failed.',
        draftSummary: 'Summary failed.',
      });
    });
    await t.action(internal.talks.draftTalkFromTranscript, { talkId });

    const skipped = await t.run(
      async (ctx) => await ctx.db.get('talks', talkId)
    );

    expect(skipped?.summary).toBe('Saved summary.');
    expect(skipped?.draftSummary).toBeUndefined();
    expect(skipped?.draftStudy).toBeUndefined();
  });
});

describe('confirmed transcript generation', () => {
  it('stops for confirmation and remembers the talk was auto-drafting', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      replyWith(NEEDS_CONFIRMATION_REPLY);
      const talkId = await createTalk(asAdmin, speakerId, 'No Captions');

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(await loadLatestFetch(t, talkId)).toMatchObject({
        continueDraft: true,
        errorCode: 'NEEDS_CONFIRMATION',
        status: 'failed',
      });
      expect(saved.talk?.summary).toBeUndefined();
      expect(saved.study).toBeNull();
    });
  });

  it('resumes a confirmed job without confirming again, then drafts', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      replyWith(NEEDS_CONFIRMATION_REPLY);
      const talkId = await createTalk(asAdmin, speakerId, 'No Captions');

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const requests = replyWith(toProcessingReply(), SUCCESS_REPLY);

      await asAdmin.mutation(api.talks.createTalkTranscriptFetch, {
        confirmCost: true,
        talkId,
      });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(toRequestBodies(requests)).toEqual([
        { confirm: true, url: YOUTUBE_URL },
        { jobId: 'job-1', url: YOUTUBE_URL },
      ]);
      expect(saved.transcript).toMatchObject({
        source: 'hosted_stt',
        text: FETCHED_TRANSCRIPT,
      });
      expect(saved.talk?.summary).toBe(GENERATED_SUMMARY);
      expect(saved.study).toMatchObject({ body: GENERATED_STUDY });
    });
  });

  it('keeps an approved job marked as generated after a cancel and a new run', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      replyWith(NEEDS_CONFIRMATION_REPLY);
      const talkId = await createTalk(asAdmin, speakerId, 'No Captions');

      await t.finishAllScheduledFunctions(vi.runAllTimers);
      replyWith(toProcessingReply(), SUCCESS_REPLY);
      await asAdmin.mutation(api.talks.createTalkTranscriptFetch, {
        confirmCost: true,
        talkId,
      });
      vi.runOnlyPendingTimers();
      await t.finishInProgressScheduledFunctions();
      await asAdmin.mutation(api.talks.cancelTalkGeneration, { talkId });
      await asAdmin.mutation(api.talks.startTalkGeneration, { talkId });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.transcript?.source).toBe('hosted_stt');
    });
  });

  it('starts no drafts for a talk that was not auto-drafting', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      const talkId = await t.run(async (ctx) => {
        const id = await insertTalk(ctx, { speakerId, status: 'draft' });

        await ctx.db.insert('talkTranscriptFetches', {
          checkedAt: Date.now(),
          errorCode: 'NEEDS_CONFIRMATION',
          message: 'Needs confirmation.',
          status: 'failed',
          talkId: id,
        });

        return id;
      });

      replyWith(SUCCESS_REPLY);
      await asAdmin.mutation(api.talks.createTalkTranscriptFetch, {
        confirmCost: true,
        talkId,
      });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.transcript?.text).toBe(FETCHED_TRANSCRIPT);
      expect(saved.talk?.summary).toBeUndefined();
      expect(saved.study).toBeNull();
    });
  });

  it('stores over budget after a confirm and starts no drafts', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      replyWith(NEEDS_CONFIRMATION_REPLY);
      const talkId = await createTalk(asAdmin, speakerId, 'No Captions');

      await t.finishAllScheduledFunctions(vi.runAllTimers);
      replyWith(OVER_BUDGET_REPLY);
      await asAdmin.mutation(api.talks.createTalkTranscriptFetch, {
        confirmCost: true,
        talkId,
      });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(await loadLatestFetch(t, talkId)).toMatchObject({
        cost: {
          creditsLeft: 30,
          creditsResetAt: Date.parse(CREDITS_RESET_AT),
          estimatedCredits: 84,
        },
        errorCode: 'OVER_BUDGET',
        retryAfter: Date.parse(CREDITS_RESET_AT),
      });
      expect(saved.transcript).toBeNull();
      expect(saved.talk?.summary).toBeUndefined();
    });
  });

  it('keeps the auto-draft marker through a plain get after over budget', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      replyWith(OVER_BUDGET_REPLY);
      const talkId = await createTalk(asAdmin, speakerId, 'No Captions');

      await t.finishAllScheduledFunctions(vi.runAllTimers);
      replyWith(NEEDS_CONFIRMATION_REPLY);
      await asAdmin.mutation(api.talks.createTalkTranscriptFetch, { talkId });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      expect(await loadLatestFetch(t, talkId)).toMatchObject({
        continueDraft: true,
        errorCode: 'NEEDS_CONFIRMATION',
      });

      replyWith(SUCCESS_REPLY);
      await asAdmin.mutation(api.talks.createTalkTranscriptFetch, {
        confirmCost: true,
        talkId,
      });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.talk?.summary).toBe(GENERATED_SUMMARY);
    });
  });

  it('refuses a confirm unless the latest run needs confirmation', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      replyWith(NEEDS_CONFIRMATION_REPLY);
      const talkId = await createTalk(asAdmin, speakerId, 'No Captions');

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      await t.run(async (ctx) => {
        await ctx.db.insert('talkTranscriptFetches', {
          checkedAt: Date.now(),
          errorCode: 'NO_TRANSCRIPT',
          message: 'No transcript.',
          status: 'failed',
          talkId,
        });
      });
      await expect(
        asAdmin.mutation(api.talks.createTalkTranscriptFetch, {
          confirmCost: true,
          confirmRefetch: true,
          talkId,
        })
      ).rejects.toMatchObject({
        data: { errorCode: ErrorCodes.VALIDATION_FAILED },
      });
    });
  });

  it('starts no second run while a confirmed run is waiting on the service', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      replyWith(NEEDS_CONFIRMATION_REPLY);
      const talkId = await createTalk(asAdmin, speakerId, 'No Captions');

      await t.finishAllScheduledFunctions(vi.runAllTimers);
      await asAdmin.mutation(api.talks.createTalkTranscriptFetch, {
        confirmCost: true,
        talkId,
      });

      expect(await loadLatestFetch(t, talkId)).toMatchObject({
        status: 'pending',
      });
      await expect(
        asAdmin.mutation(api.talks.createTalkTranscriptFetch, { talkId })
      ).rejects.toMatchObject({
        data: { errorCode: ErrorCodes.VALIDATION_FAILED },
      });
      await expect(
        asAdmin.mutation(api.talks.createTalkTranscriptFetch, {
          confirmCost: true,
          talkId,
        })
      ).rejects.toMatchObject({
        data: { errorCode: ErrorCodes.VALIDATION_FAILED },
      });
    });
  });

  it('saves a transcript pasted instead of paying, and stops asking', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      replyWith(NEEDS_CONFIRMATION_REPLY);
      const talkId = await createTalk(asAdmin, speakerId, 'Pasted Talk');

      await t.finishAllScheduledFunctions(vi.runAllTimers);
      expect(await loadLatestFetch(t, talkId)).toMatchObject({
        errorCode: 'NEEDS_CONFIRMATION',
      });

      await asAdmin.mutation(api.talks.updateTalkTranscript, {
        talkId,
        text: ' Pasted transcript. ',
      });

      const saved = await loadDraft(t, talkId);

      expect(saved.transcript).toMatchObject({
        source: 'manual',
        status: 'done',
        text: 'Pasted transcript.',
      });
      expect(saved.talk?.hasTranscript).toBe(true);
      expect(await loadLatestFetch(t, talkId)).toBeNull();
    });
  });

  it('stores the video title and description from a fetch', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      replyWith({
        body: {
          description: 'Romans 8:28',
          text: FETCHED_TRANSCRIPT,
          title: 'The Joy of the Lord',
        },
        status: 200,
      });

      const talkId = await createTalk(asAdmin, speakerId, 'Video Talk');

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const { transcript } = await loadDraft(t, talkId);

      expect(transcript).toMatchObject({
        sourceDescription: 'Romans 8:28',
        sourceTitle: 'The Joy of the Lord',
        text: FETCHED_TRANSCRIPT,
      });
    });
  });

  it('replaces a saved transcript on a confirmed re-fetch', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      replyWith({
        body: {
          description: 'Old description',
          text: FETCHED_TRANSCRIPT,
          title: 'Old Title',
        },
        status: 200,
      });

      const talkId = await createTalk(asAdmin, speakerId, 'Saved Talk');

      await t.finishAllScheduledFunctions(vi.runAllTimers);
      await t.run(async (ctx) => {
        await ctx.db.insert('talkTranscriptFetches', {
          checkedAt: Date.now(),
          continueDraft: true,
          errorCode: 'NEEDS_CONFIRMATION',
          message: 'Needs confirmation.',
          status: 'failed',
          talkId,
        });
      });

      const requests = replyWith({
        body: { text: 'Replacement transcript.' },
        status: 200,
      });

      await asAdmin.mutation(api.talks.createTalkTranscriptFetch, {
        confirmCost: true,
        confirmRefetch: true,
        talkId,
      });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      expect(toRequestBodies(requests)).toEqual([
        { confirm: true, url: YOUTUBE_URL },
      ]);
      const saved = await loadDraft(t, talkId);

      expect(saved.transcript?.text).toBe('Replacement transcript.');
      expect(saved.transcript?.sourceDescription).toBeUndefined();
      expect(saved.transcript?.sourceTitle).toBeUndefined();
    });
  });
});

describe('generation runs', () => {
  async function insertTalkWithTranscript(
    t: ConvexTest,
    speakerId: Id<'speakers'>
  ) {
    return await t.run(async (ctx) => {
      const talkId = await insertTalk(ctx, {
        mediaUrl: YOUTUBE_URL,
        slug: 'has-transcript',
        speakerId,
        status: 'draft',
        title: 'Has Transcript',
      });

      await ctx.db.insert('talkTranscripts', {
        source: 'youtube_captions',
        status: 'done',
        talkId,
        text: FETCHED_TRANSCRIPT,
      });

      return talkId;
    });
  }

  it('drafts from the saved transcript without fetching it again', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      const requests = replyWith(SUCCESS_REPLY);
      const talkId = await insertTalkWithTranscript(t, speakerId);

      await asAdmin.mutation(api.talks.startTalkGeneration, { talkId });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(requests).toHaveLength(0);
      expect(saved.talk?.summary).toBe(GENERATED_SUMMARY);
      expect(saved.study?.body).toBe(GENERATED_STUDY);
      expect(saved.talk?.detailSuggestions?.status).toBe('ready');
    });
  });

  it('refuses to start while a run is going', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      const talkId = await insertTalkWithTranscript(t, speakerId);

      await asAdmin.mutation(api.talks.startTalkGeneration, { talkId });

      await expect(
        asAdmin.mutation(api.talks.startTalkGeneration, { talkId })
      ).rejects.toMatchObject({
        data: expect.objectContaining({
          errorCode: ErrorCodes.VALIDATION_FAILED,
        }),
      });
    });
  });

  it('keeps the summary and drops the study and details when canceled during the study', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      const talkId = await insertTalkWithTranscript(t, speakerId);
      const gateway = serveAiGateway({
        ...GATEWAY_REPLIES,
        study: async () => {
          await asAdmin.mutation(api.talks.cancelTalkGeneration, { talkId });

          return GENERATED_STUDY;
        },
      });

      await asAdmin.mutation(api.talks.startTalkGeneration, { talkId });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.talk?.summary).toBe(GENERATED_SUMMARY);
      expect(saved.study).toBeNull();
      expect(saved.talk?.draftStudy).toBeUndefined();
      expect(saved.talk?.draftSummary).toBeUndefined();
      expect(saved.talk?.detailSuggestions).toBeUndefined();
      expect(gateway.map(({ kind }) => kind)).not.toContain('details');
    });
  });

  it('lets a run started after a cancel finish without the old run writing over it', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      const talkId = await insertTalkWithTranscript(t, speakerId);
      let calls = 0;

      serveAiGateway({
        ...GATEWAY_REPLIES,
        study: async () => {
          calls += 1;

          if (calls === 1) {
            await asAdmin.mutation(api.talks.cancelTalkGeneration, { talkId });
            await asAdmin.mutation(api.talks.startTalkGeneration, { talkId });

            return 'Old study.';
          }

          return 'New study.';
        },
      });

      await asAdmin.mutation(api.talks.startTalkGeneration, { talkId });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.study?.body).toBe('New study.');
      expect(saved.talk?.draftStudy).toBeUndefined();
      expect(saved.talk?.detailSuggestions?.status).toBe('ready');
    });
  });

  it('runs the whole chain for a draft with only a media URL', async () => {
    await withDraftNetwork(async ({ asAdmin, t }) => {
      replyWith({
        body: { ...SUCCESS_REPLY.body, title: 'Video Title' },
        status: 200,
      });
      const talkId = await asAdmin.mutation(api.talks.createTalk, {
        mediaUrl: YOUTUBE_URL,
      });

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.talk?.summary).toBe(GENERATED_SUMMARY);
      expect(saved.study?.body).toBe(GENERATED_STUDY);
      expect(saved.talk?.detailSuggestions?.status).toBe('ready');
    });
  });

  it('resumes the same transcript job after a cancel and a new run', async () => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      const requests = replyWith(toProcessingReply(), SUCCESS_REPLY);
      const talkId = await createTalk(asAdmin, speakerId, 'Long Talk');

      vi.runOnlyPendingTimers();
      await t.finishInProgressScheduledFunctions();
      await asAdmin.mutation(api.talks.cancelTalkGeneration, { talkId });

      expect(await loadLatestFetch(t, talkId)).toMatchObject({
        jobId: 'job-1',
        status: 'canceled',
      });

      await asAdmin.mutation(api.talks.startTalkGeneration, { talkId });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(toRequestBodies(requests)).toEqual([
        { url: YOUTUBE_URL },
        { jobId: 'job-1', url: YOUTUBE_URL },
      ]);
      expect(saved.talk?.summary).toBe(GENERATED_SUMMARY);
    });
  });
});

describe('changing the media URL during a transcript fetch', () => {
  async function startLongFetch(
    { asAdmin, speakerId, t }: Awaited<ReturnType<typeof seedAdmin>>,
    ...replies: ApiReply[]
  ) {
    const requests = replyWith(toProcessingReply(), ...replies);
    const talkId = await createTalk(asAdmin, speakerId, 'Long Talk');

    vi.runOnlyPendingTimers();
    await t.finishInProgressScheduledFunctions();

    return { requests, talkId };
  }

  it('drops the running fetch and drafts nothing from it', async () => {
    await withDraftNetwork(async (seed) => {
      const { asAdmin, t } = seed;
      const { requests, talkId } = await startLongFetch(seed, SUCCESS_REPLY);

      await asAdmin.mutation(api.talks.updateTalk, {
        mediaUrl: AUDIO_URL,
        talkId,
      });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(toRequestBodies(requests)).toEqual([{ url: YOUTUBE_URL }]);
      expect(await loadLatestFetch(t, talkId)).toBeNull();
      expect(saved.transcript).toBeNull();
      expect(saved.study).toBeNull();
      expect(saved.talk?.summary).toBeUndefined();
      expect(saved.talk?.draftSummary).toBeUndefined();
    });
  });

  it('starts the next run on the new URL without the old job', async () => {
    await withDraftNetwork(async (seed) => {
      const { asAdmin, t } = seed;
      const { requests, talkId } = await startLongFetch(seed, SUCCESS_REPLY);

      await asAdmin.mutation(api.talks.updateTalk, {
        mediaUrl: AUDIO_URL,
        talkId,
      });
      await asAdmin.mutation(api.talks.startTalkGeneration, { talkId });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(toRequestBodies(requests)).toEqual([
        { url: YOUTUBE_URL },
        { url: AUDIO_URL },
      ]);
      expect(saved.transcript?.text).toBe(FETCHED_TRANSCRIPT);
      expect(saved.talk?.summary).toBe(GENERATED_SUMMARY);
    });
  });

  it.each([
    ['still processing', toProcessingReply()],
    ['finished', SUCCESS_REPLY],
  ])('saves nothing when an answer in flight is %s', async (_name, reply) => {
    await withDraftNetwork(async ({ asAdmin, speakerId, t }) => {
      const talkId = await createTalk(asAdmin, speakerId, 'Long Talk');

      serveTranscriptsApi(async () => {
        await asAdmin.mutation(api.talks.updateTalk, {
          mediaUrl: AUDIO_URL,
          talkId,
        });

        return HttpResponse.json(reply.body, { status: reply.status });
      });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.talk?.mediaUrl).toBe(AUDIO_URL);
      expect(await loadLatestFetch(t, talkId)).toBeNull();
      expect(saved.transcript).toBeNull();
      expect(saved.talk?.draftSummary).toBeUndefined();
    });
  });
});

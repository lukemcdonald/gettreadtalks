import type { Id } from '../../_generated/dataModel';

import { vi } from 'vitest';

import { api, internal } from '../../_generated/api';
import { ErrorCodes } from '../../lib/errors';
import { createConvexTest, signInAs } from '../../test.setup';
import { insertSpeaker } from '../speakers/test.factory';
import { talkStudyGenerator } from '../talkFeatures/study/generate';
import { talkDetailsGenerator } from './detailsSuggest';
import { talkSummaryGenerator } from './summaryGenerate';
import { insertTalk } from './test.factory';
import { talkTranscriptFetcher } from './transcriptFetch';

const AUDIO_URL = 'https://example.com/talk.mp3';
const FETCHED_TRANSCRIPT = 'Fetched transcript.';
const GENERATED_STUDY = 'Generated study draft.';
const GENERATED_SUMMARY = 'Generated summary draft.';
const YOUTUBE_URL = 'https://www.youtube.com/watch?v=0SVTl4Xa5fY';

type ConvexTest = ReturnType<typeof createConvexTest>;
type FetchOptions = Parameters<typeof talkTranscriptFetcher.fetch>[2];
type FetchReply = Awaited<ReturnType<typeof talkTranscriptFetcher.fetch>>;

const CREDITS_RESET_AT = Date.parse('2026-12-01T00:00:00.000Z');

const NEEDS_CONFIRMATION_REPLY = {
  cost: {
    creditsLeft: 100,
    creditsResetAt: CREDITS_RESET_AT,
    durationSeconds: 2520,
    estimatedCredits: 42,
  },
  errorCode: 'NEEDS_CONFIRMATION',
  message: 'Needs confirmation.',
  status: 'failed',
} as const satisfies FetchReply;

const OVER_BUDGET_REPLY = {
  cost: {
    creditsLeft: 30,
    creditsResetAt: CREDITS_RESET_AT,
    estimatedCredits: 84,
  },
  errorCode: 'OVER_BUDGET',
  message: 'Over budget.',
  retryAfter: CREDITS_RESET_AT,
  status: 'failed',
} as const satisfies FetchReply;

const SUCCESS_REPLY = {
  status: 'success',
  text: FETCHED_TRANSCRIPT,
} as const satisfies FetchReply;

function replyWith(...replies: FetchReply[]) {
  const fetchMock = vi.fn(
    (_url: string, _token: string, _options?: FetchOptions) =>
      Promise.resolve(replies.length > 1 ? replies.shift() : replies[0])
  );

  talkTranscriptFetcher.fetch = fetchMock as typeof talkTranscriptFetcher.fetch;

  return fetchMock;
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

async function withDraftMocks(
  run: (seed: Awaited<ReturnType<typeof seedAdmin>>) => Promise<void>
) {
  vi.useFakeTimers();
  const previousFetch = talkTranscriptFetcher.fetch;
  const previousKey = process.env.AI_GATEWAY_API_KEY;
  const previousDetails = talkDetailsGenerator.generate;
  const previousStudy = talkStudyGenerator.generate;
  const previousSummary = talkSummaryGenerator.generate;

  talkTranscriptFetcher.fetch = () =>
    Promise.resolve({ status: 'success', text: FETCHED_TRANSCRIPT });
  talkDetailsGenerator.generate = () =>
    Promise.resolve({
      format: 'sermon',
      scripture: 'Romans 8',
      speakerName: '',
      title: 'Suggested Title',
      topics: [],
    });
  talkStudyGenerator.generate = () => Promise.resolve(GENERATED_STUDY);
  talkSummaryGenerator.generate = () =>
    Promise.resolve({ flags: [], summary: GENERATED_SUMMARY });
  process.env.AI_GATEWAY_API_KEY = 'test-gateway-key';

  try {
    await run(await seedAdmin());
  } finally {
    talkTranscriptFetcher.fetch = previousFetch;
    talkDetailsGenerator.generate = previousDetails;
    talkStudyGenerator.generate = previousStudy;
    talkSummaryGenerator.generate = previousSummary;
    vi.useRealTimers();

    if (previousKey === undefined) {
      delete process.env.AI_GATEWAY_API_KEY;
    } else {
      process.env.AI_GATEWAY_API_KEY = previousKey;
    }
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
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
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
      expect(audio.talk?.status).toBe('draft');
      expect(audio.study).toMatchObject({
        body: GENERATED_STUDY,
      });
    });
  });

  it('suggests details after the summary and study', async () => {
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      const calls: string[] = [];

      talkSummaryGenerator.generate = () => {
        calls.push('summary');

        return Promise.resolve({ flags: [], summary: GENERATED_SUMMARY });
      };
      talkStudyGenerator.generate = () => {
        calls.push('study');

        return Promise.resolve(GENERATED_STUDY);
      };
      talkDetailsGenerator.generate = () => {
        calls.push('details');

        return Promise.resolve({
          format: 'sermon',
          scripture: 'Romans 8',
          speakerName: '',
          title: 'Suggested Title',
          topics: [],
        });
      };
      const talkId = await createTalk(asAdmin, speakerId, 'Suggested Talk');

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(calls).toEqual(['summary', 'study', 'details']);
      expect(saved.talk?.detailSuggestions).toMatchObject({
        format: 'sermon',
        scripture: 'Romans 8',
        status: 'ready',
      });
      expect(saved.talk?.format).toBeUndefined();
      expect(saved.talk?.scripture).toBeUndefined();
    });
  });

  it('keeps the summary and study when suggesting details fails', async () => {
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      talkDetailsGenerator.generate = () => Promise.reject(new Error('boom'));
      const talkId = await createTalk(asAdmin, speakerId, 'Failed Details');

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.talk?.summary).toBe(GENERATED_SUMMARY);
      expect(saved.study?.body).toBe(GENERATED_STUDY);
      expect(saved.talk?.detailSuggestions?.status).toBe('failed');
    });
  });

  it('does not overwrite an existing transcript, summary, or study', async () => {
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      talkTranscriptFetcher.fetch = () =>
        Promise.resolve({ status: 'success', text: 'Replacement transcript.' });
      talkSummaryGenerator.generate = () =>
        Promise.resolve({ flags: [], summary: 'Replacement summary.' });
      talkStudyGenerator.generate = () => Promise.resolve('Replacement study.');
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
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      const fetchMock = vi.fn(
        (_url: string, _token: string, options?: FetchOptions) =>
          Promise.resolve(
            options?.jobId
              ? { status: 'success' as const, text: FETCHED_TRANSCRIPT }
              : {
                  jobId: 'job-1',
                  mediaUrl: AUDIO_URL,
                  retryAfter: Date.now() + 15_000,
                  status: 'processing' as const,
                }
          )
      );
      talkTranscriptFetcher.fetch = fetchMock;
      const talkId = await createTalk(asAdmin, speakerId, 'Long Talk');

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(
        fetchMock.mock.calls.map(([url, , options]) => [url, options?.jobId])
      ).toEqual([
        [YOUTUBE_URL, undefined],
        [AUDIO_URL, 'job-1'],
      ]);
      expect(saved.transcript?.text).toBe(FETCHED_TRANSCRIPT);
      expect(saved.talk?.summary).toBe(GENERATED_SUMMARY);
    });
  });

  it('stops when the transcript fetch fails', async () => {
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      talkTranscriptFetcher.fetch = () =>
        Promise.resolve({
          errorCode: 'NO_TRANSCRIPT',
          message: 'No transcript is available for this talk.',
          status: 'failed',
        });
      const talkId = await createTalk(asAdmin, speakerId, 'No Captions');

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.transcript).toBeNull();
      expect(saved.talk?.summary).toBeUndefined();
      expect(saved.study).toBeNull();
    });
  });

  it('drafts the study when summary generation fails', async () => {
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      talkSummaryGenerator.generate = () => Promise.reject(new Error('boom'));
      const talkId = await createTalk(asAdmin, speakerId, 'Summary Failed');

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.talk?.summary).toBeUndefined();
      expect(saved.study).toMatchObject({
        body: GENERATED_STUDY,
      });
    });
  });

  it('clears a stored failure when that step is saved or skipped', async () => {
    const { asAdmin, speakerId, t } = await seedAdmin();
    const talkId = await t.run(async (ctx) => {
      const id = await insertTalk(ctx, {
        speakerId,
        status: 'backlog',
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

    await asAdmin.mutation(api.talks.updateTalkSummary, {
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
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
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
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      replyWith(NEEDS_CONFIRMATION_REPLY);
      const talkId = await createTalk(asAdmin, speakerId, 'No Captions');

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const fetchMock = replyWith(
        {
          jobId: 'job-1',
          mediaUrl: YOUTUBE_URL,
          retryAfter: Date.now() + 15_000,
          status: 'processing',
        },
        SUCCESS_REPLY
      );

      await asAdmin.mutation(api.talks.createTalkTranscriptFetch, {
        confirmCost: true,
        talkId,
      });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(fetchMock.mock.calls.map((call) => call[2])).toEqual([
        { confirm: true },
        { jobId: 'job-1' },
      ]);
      expect(saved.transcript?.text).toBe(FETCHED_TRANSCRIPT);
      expect(saved.talk?.summary).toBe(GENERATED_SUMMARY);
      expect(saved.study).toMatchObject({ body: GENERATED_STUDY });
    });
  });

  it('starts no drafts for a talk that was not auto-drafting', async () => {
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      const talkId = await t.run(async (ctx) => {
        const id = await insertTalk(ctx, { speakerId, status: 'backlog' });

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
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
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
        cost: OVER_BUDGET_REPLY.cost,
        errorCode: 'OVER_BUDGET',
        retryAfter: CREDITS_RESET_AT,
      });
      expect(saved.transcript).toBeNull();
      expect(saved.talk?.summary).toBeUndefined();
    });
  });

  it('keeps the auto-draft marker through a plain get after over budget', async () => {
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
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
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      replyWith(NEEDS_CONFIRMATION_REPLY);
      const talkId = await createTalk(asAdmin, speakerId, 'No Captions');

      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const fetchMock = replyWith(SUCCESS_REPLY);

      await asAdmin.mutation(api.talks.createTalkTranscriptFetch, {
        confirmCost: true,
        talkId,
      });
      await expect(
        asAdmin.mutation(api.talks.createTalkTranscriptFetch, {
          confirmCost: true,
          talkId,
        })
      ).rejects.toMatchObject({
        data: { errorCode: ErrorCodes.VALIDATION_FAILED },
      });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      expect(fetchMock).toHaveBeenCalledTimes(1);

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

  it('refuses a confirm while a confirmed run is still waiting on the service', async () => {
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      replyWith(NEEDS_CONFIRMATION_REPLY);
      const talkId = await createTalk(asAdmin, speakerId, 'No Captions');

      await t.finishAllScheduledFunctions(vi.runAllTimers);
      await asAdmin.mutation(api.talks.createTalkTranscriptFetch, {
        confirmCost: true,
        talkId,
      });
      // A summary request in that window records a newer needs-confirmation run.
      await t.run(async (ctx) => {
        await ctx.db.insert('talkTranscriptFetches', {
          checkedAt: Date.now(),
          errorCode: 'NEEDS_CONFIRMATION',
          message: 'Needs confirmation.',
          status: 'failed',
          talkId,
        });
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

  it('starts no second run while a confirmed run is waiting on the service', async () => {
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      replyWith(NEEDS_CONFIRMATION_REPLY);
      const talkId = await createTalk(asAdmin, speakerId, 'No Captions');

      await t.finishAllScheduledFunctions(vi.runAllTimers);
      await asAdmin.mutation(api.talks.createTalkTranscriptFetch, {
        confirmCost: true,
        talkId,
      });

      const run = await t.mutation(
        internal.talks.insertPendingTalkTranscriptFetch,
        { talkId }
      );

      expect(run).toBeNull();
      expect(await loadLatestFetch(t, talkId)).toMatchObject({
        status: 'pending',
      });
      await expect(
        asAdmin.mutation(api.talks.createTalkTranscriptFetch, { talkId })
      ).rejects.toMatchObject({
        data: { errorCode: ErrorCodes.VALIDATION_FAILED },
      });
    });
  });

  it('stores the video title and description from a fetch', async () => {
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      replyWith({
        description: 'Romans 8:28',
        status: 'success',
        text: FETCHED_TRANSCRIPT,
        title: 'The Joy of the Lord',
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
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      replyWith({
        description: 'Old description',
        status: 'success',
        text: FETCHED_TRANSCRIPT,
        title: 'Old Title',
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

      const fetchMock = replyWith({
        status: 'success',
        text: 'Replacement transcript.',
      });

      await asAdmin.mutation(api.talks.createTalkTranscriptFetch, {
        confirmCost: true,
        confirmRefetch: true,
        talkId,
      });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      expect(fetchMock.mock.calls[0]?.[2]).toEqual({ confirm: true });
      const saved = await loadDraft(t, talkId);

      expect(saved.transcript?.text).toBe('Replacement transcript.');
      expect(saved.transcript?.sourceDescription).toBeUndefined();
      expect(saved.transcript?.sourceTitle).toBeUndefined();
    });
  });
});

describe('transcript fetched before create', () => {
  async function createWithPrefetched(
    seed: Awaited<ReturnType<typeof seedAdmin>>,
    prefetchedTranscript: {
      jobId?: string;
      mediaUrl: string;
      serviceUrl?: string;
      sourceTitle?: string;
      text?: string;
    }
  ) {
    return await seed.asAdmin.mutation(api.talks.createTalk, {
      mediaUrl: YOUTUBE_URL,
      prefetchedTranscript,
      speakerId: seed.speakerId,
      title: 'Prefetched Talk',
    });
  }

  it('keeps the fetched transcript and drafts without fetching again', async () => {
    await withDraftMocks(async (seed) => {
      const fetchMock = replyWith(SUCCESS_REPLY);
      const talkId = await createWithPrefetched(seed, {
        mediaUrl: YOUTUBE_URL,
        sourceTitle: 'Video Title',
        text: 'Prefetched transcript.',
      });

      expect(await loadDraft(seed.t, talkId)).toMatchObject({
        talk: { hasTranscript: true },
      });

      await seed.t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(seed.t, talkId);

      expect(fetchMock).not.toHaveBeenCalled();
      expect(saved.transcript).toMatchObject({
        sourceTitle: 'Video Title',
        text: 'Prefetched transcript.',
      });
      expect(saved.talk?.summary).toBe(GENERATED_SUMMARY);
    });
  });

  it('resumes a still-processing job without confirming again', async () => {
    await withDraftMocks(async (seed) => {
      const fetchMock = replyWith(SUCCESS_REPLY);
      const talkId = await createWithPrefetched(seed, {
        jobId: 'job-1',
        mediaUrl: YOUTUBE_URL,
        serviceUrl: AUDIO_URL,
      });

      expect(await loadLatestFetch(seed.t, talkId)).toMatchObject({
        jobId: 'job-1',
        status: 'pending',
      });

      await seed.t.finishAllScheduledFunctions(vi.runAllTimers);

      expect(
        fetchMock.mock.calls.map(([url, , options]) => [url, options])
      ).toEqual([[AUDIO_URL, { jobId: 'job-1' }]]);
      expect(await loadDraft(seed.t, talkId)).toMatchObject({
        transcript: { text: FETCHED_TRANSCRIPT },
      });
    });
  });

  it('ignores a result fetched for a different media URL', async () => {
    await withDraftMocks(async (seed) => {
      const fetchMock = replyWith(SUCCESS_REPLY);
      const talkId = await createWithPrefetched(seed, {
        jobId: 'job-1',
        mediaUrl: AUDIO_URL,
        serviceUrl: AUDIO_URL,
        text: 'Transcript for another URL.',
      });

      expect(await loadDraft(seed.t, talkId)).toMatchObject({
        transcript: null,
      });

      await seed.t.finishAllScheduledFunctions(vi.runAllTimers);

      expect(
        fetchMock.mock.calls.map(([url, , options]) => [url, options?.jobId])
      ).toEqual([[YOUTUBE_URL, undefined]]);
      expect(await loadDraft(seed.t, talkId)).toMatchObject({
        transcript: { text: FETCHED_TRANSCRIPT },
      });
    });
  });

  it('fetches as usual when the result holds neither text nor a job', async () => {
    await withDraftMocks(async (seed) => {
      const fetchMock = replyWith(SUCCESS_REPLY);
      const talkId = await createWithPrefetched(seed, {
        mediaUrl: YOUTUBE_URL,
      });

      await seed.t.finishAllScheduledFunctions(vi.runAllTimers);

      expect(
        fetchMock.mock.calls.map(([url, , options]) => [url, options?.jobId])
      ).toEqual([[YOUTUBE_URL, undefined]]);
      expect(await loadDraft(seed.t, talkId)).toMatchObject({
        transcript: { text: FETCHED_TRANSCRIPT },
      });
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
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      const fetchMock = replyWith(SUCCESS_REPLY);
      const talkId = await insertTalkWithTranscript(t, speakerId);

      await asAdmin.mutation(api.talks.startTalkGeneration, { talkId });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(fetchMock).not.toHaveBeenCalled();
      expect(saved.talk?.summary).toBe(GENERATED_SUMMARY);
      expect(saved.study?.body).toBe(GENERATED_STUDY);
      expect(saved.talk?.detailSuggestions?.status).toBe('ready');
    });
  });

  it('refuses to start while a run is going', async () => {
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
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
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      const talkId = await insertTalkWithTranscript(t, speakerId);
      const detailsGenerate = vi.fn(talkDetailsGenerator.generate);

      talkDetailsGenerator.generate = detailsGenerate;
      talkStudyGenerator.generate = async () => {
        await asAdmin.mutation(api.talks.cancelTalkGeneration, { talkId });

        return GENERATED_STUDY;
      };

      await asAdmin.mutation(api.talks.startTalkGeneration, { talkId });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.talk?.summary).toBe(GENERATED_SUMMARY);
      expect(saved.study).toBeNull();
      expect(saved.talk?.draftStudy).toBeUndefined();
      expect(saved.talk?.draftSummary).toBeUndefined();
      expect(saved.talk?.detailSuggestions).toBeUndefined();
      expect(detailsGenerate).not.toHaveBeenCalled();
    });
  });

  it('lets a run started after a cancel finish without the old run writing over it', async () => {
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      const talkId = await insertTalkWithTranscript(t, speakerId);
      let calls = 0;

      talkStudyGenerator.generate = async () => {
        calls += 1;

        if (calls === 1) {
          await asAdmin.mutation(api.talks.cancelTalkGeneration, { talkId });
          await asAdmin.mutation(api.talks.startTalkGeneration, { talkId });

          return 'Old study.';
        }

        return 'New study.';
      };

      await asAdmin.mutation(api.talks.startTalkGeneration, { talkId });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.study?.body).toBe('New study.');
      expect(saved.talk?.draftStudy).toBeUndefined();
      expect(saved.talk?.detailSuggestions?.status).toBe('ready');
    });
  });

  it('stores the speaker name the details step suggests', async () => {
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      const talkId = await insertTalkWithTranscript(t, speakerId);

      talkDetailsGenerator.generate = () =>
        Promise.resolve({
          format: '',
          scripture: '',
          speakerName: 'John Owen',
          title: '',
          topics: [],
        });

      await asAdmin.mutation(api.talks.startTalkGeneration, { talkId });
      await t.finishAllScheduledFunctions(vi.runAllTimers);

      const saved = await loadDraft(t, talkId);

      expect(saved.talk?.detailSuggestions?.speakerName).toBe('John Owen');
    });
  });

  it('runs the whole chain for a draft with only a media URL', async () => {
    await withDraftMocks(async ({ asAdmin, t }) => {
      replyWith({ ...SUCCESS_REPLY, title: 'Video Title' });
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
    await withDraftMocks(async ({ asAdmin, speakerId, t }) => {
      const fetchMock = replyWith(
        {
          jobId: 'job-1',
          mediaUrl: YOUTUBE_URL,
          retryAfter: Date.now() + 15_000,
          status: 'processing',
        },
        SUCCESS_REPLY
      );
      const talkId = await createTalk(asAdmin, speakerId, 'Long Talk');

      // Only the first call runs; the resume waits on its timer.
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

      expect(fetchMock.mock.calls.map((call) => call[2]?.jobId)).toEqual([
        undefined,
        'job-1',
      ]);
      expect(saved.talk?.summary).toBe(GENERATED_SUMMARY);
    });
  });
});

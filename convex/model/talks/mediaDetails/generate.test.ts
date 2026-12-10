import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '../../../_generated/api';
import { createConvexTest, signInAs } from '../../../test.setup';
import { talkMediaDetailsGenerator } from '../mediaDetails';
import { NO_TRANSCRIPT_SOURCE_MESSAGE } from '../summary/prompt';
import {
  TRANSCRIPT_OVER_BUDGET_MESSAGE,
  talkTranscriptFetcher,
} from '../transcriptFetch';

type FetchOptions = Parameters<typeof talkTranscriptFetcher.fetch>[2];
type FetchReply = Awaited<ReturnType<typeof talkTranscriptFetcher.fetch>>;

const MEDIA_URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const CREDITS_RESET_AT = Date.parse('2026-12-01T00:00:00.000Z');

const originalFetch = talkTranscriptFetcher.fetch;
const originalGenerate = talkMediaDetailsGenerator.generate;
const originalKey = process.env.AI_GATEWAY_API_KEY;

function replyWith(reply: FetchReply) {
  const fetchMock = vi.fn(
    (_url: string, _token: string, _options?: FetchOptions) =>
      Promise.resolve(reply)
  );

  talkTranscriptFetcher.fetch = fetchMock as typeof talkTranscriptFetcher.fetch;

  return fetchMock;
}

function generateReturns(result: { speaker: string; title: string }) {
  const generateMock = vi.fn(() => Promise.resolve(result));

  talkMediaDetailsGenerator.generate = generateMock;

  return generateMock;
}

async function seed(role: 'admin' | 'user' = 'admin') {
  const t = createConvexTest();
  const { asUser } = await signInAs(t, {
    email: `${role}@example.test`,
    name: role,
    role,
  });

  return {
    generate: (args: { confirmCost?: boolean; mediaUrl?: string } = {}) =>
      asUser.action(api.talks.generateTalkFromMediaUrl, {
        mediaUrl: MEDIA_URL,
        ...args,
      }),
    t,
  };
}

async function hasWrittenRows(t: ReturnType<typeof createConvexTest>) {
  return await t.run(async (ctx) => {
    const rows = await Promise.all([
      ctx.db.query('talkTranscriptFetches').first(),
      ctx.db.query('talks').first(),
      ctx.db.query('talkTranscripts').first(),
    ]);

    return rows.some(Boolean);
  });
}

beforeEach(() => {
  process.env.AI_GATEWAY_API_KEY = 'test-gateway-key';
});

afterEach(() => {
  talkTranscriptFetcher.fetch = originalFetch;
  talkMediaDetailsGenerator.generate = originalGenerate;

  if (originalKey === undefined) {
    delete process.env.AI_GATEWAY_API_KEY;
  } else {
    process.env.AI_GATEWAY_API_KEY = originalKey;
  }
});

describe('generateTalkFromMediaUrl', () => {
  it('returns the transcript, the video title, and the speaker name without writing', async () => {
    const { generate, t } = await seed();

    replyWith({
      description: 'Pastor John Owen preaches Romans 8.',
      status: 'success',
      text: 'Welcome, today we look at Romans 8.',
      title: 'No Condemnation',
    });
    generateReturns({ speaker: ' John Owen ', title: 'Generated Title' });

    await expect(generate({ mediaUrl: ` ${MEDIA_URL} ` })).resolves.toEqual({
      mediaUrl: MEDIA_URL,
      sourceDescription: 'Pastor John Owen preaches Romans 8.',
      sourceTitle: 'No Condemnation',
      speakerName: 'John Owen',
      status: 'success',
      text: 'Welcome, today we look at Romans 8.',
      title: 'No Condemnation',
    });
    expect(await hasWrittenRows(t)).toBe(false);
  });

  it('uses the generated title when the video has none', async () => {
    const { generate } = await seed();

    replyWith({ status: 'success', text: 'A ministry page transcript.' });
    const generateMock = generateReturns({
      speaker: 'John Owen',
      title: ' Walking by the Spirit ',
    });

    await expect(generate()).resolves.toMatchObject({
      speakerName: 'John Owen',
      title: 'Walking by the Spirit',
    });
    expect(generateMock).toHaveBeenCalledWith({
      sourceDescription: '',
      sourceTitle: '',
      transcript: 'A ministry page transcript.',
    });
  });

  it('asks for cost confirmation without confirming the charge', async () => {
    const { generate } = await seed();
    const cost = {
      creditsLeft: 100,
      creditsResetAt: CREDITS_RESET_AT,
      estimatedCredits: 42,
    };
    const fetchMock = replyWith({
      cost,
      errorCode: 'NEEDS_CONFIRMATION',
      message: 'Needs confirmation.',
      status: 'failed',
    });

    await expect(generate()).resolves.toEqual({
      cost,
      status: 'needsConfirmation',
    });
    expect(fetchMock.mock.calls[0]?.[2]?.confirm).toBeFalsy();
  });

  it('returns the over-budget message when credits are short', async () => {
    const { generate } = await seed();

    replyWith({
      cost: { creditsLeft: 30, creditsResetAt: CREDITS_RESET_AT },
      errorCode: 'OVER_BUDGET',
      message: 'Over budget.',
      retryAfter: CREDITS_RESET_AT,
      status: 'failed',
    });

    await expect(generate()).resolves.toEqual({
      message: TRANSCRIPT_OVER_BUDGET_MESSAGE,
      status: 'failed',
    });
  });

  it('returns the job and service URL once the cost is confirmed', async () => {
    const { generate, t } = await seed();
    const fetchMock = replyWith({
      jobId: 'job-1',
      mediaUrl: 'https://example.com/talk.mp3',
      status: 'processing',
    });

    await expect(generate({ confirmCost: true })).resolves.toEqual({
      jobId: 'job-1',
      mediaUrl: MEDIA_URL,
      serviceUrl: 'https://example.com/talk.mp3',
      status: 'processing',
    });
    expect(fetchMock.mock.calls[0]?.[2]?.confirm).toBe(true);
    expect(await hasWrittenRows(t)).toBe(false);
  });

  it('returns the plain message when the video is not found', async () => {
    const { generate } = await seed();

    replyWith({
      errorCode: 'NOT_FOUND',
      message: 'The video was not found. It may be deleted or private.',
      status: 'failed',
    });

    await expect(generate()).resolves.toEqual({
      message: 'The video was not found. It may be deleted or private.',
      status: 'failed',
    });
  });

  it('rejects a URL the transcript service cannot read without fetching', async () => {
    const { generate } = await seed();
    const fetchMock = replyWith({ status: 'success', text: 'Unused.' });

    await expect(generate({ mediaUrl: 'not a url' })).resolves.toEqual({
      message: NO_TRANSCRIPT_SOURCE_MESSAGE,
      status: 'failed',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps the video title and drops the speaker when the model fails', async () => {
    const { generate } = await seed();

    replyWith({ status: 'success', text: 'Transcript.', title: 'Video Title' });
    talkMediaDetailsGenerator.generate = () =>
      Promise.reject(new Error('boom'));

    const result = await generate();

    expect(result).toMatchObject({ status: 'success', title: 'Video Title' });
    expect(result).not.toHaveProperty('speakerName');
  });

  it('never calls the model without an AI key', async () => {
    const { generate } = await seed();

    delete process.env.AI_GATEWAY_API_KEY;
    replyWith({ status: 'success', text: 'Transcript.', title: 'Video Title' });
    const generateMock = generateReturns({ speaker: 'John Owen', title: 'X' });

    await expect(generate()).resolves.toMatchObject({
      status: 'success',
      title: 'Video Title',
    });
    expect(generateMock).not.toHaveBeenCalled();
  });

  it('rejects a non-admin before fetching', async () => {
    const { generate } = await seed('user');
    const fetchMock = replyWith({ status: 'success', text: 'Unused.' });

    await expect(generate()).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

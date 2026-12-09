import { afterEach, describe, expect, it, vi } from 'vitest';

import { NO_TRANSCRIPT_SOURCE_MESSAGE } from '../summary/prompt';
import {
  TRANSCRIPT_CONFIRM_COST_MESSAGE,
  TRANSCRIPT_OVER_BUDGET_MESSAGE,
  fetchTranscript,
  toGenerateTranscriptEnsureFailure,
} from '../transcriptFetch';

const MEDIA_URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

function mockResponse(status: number, body: unknown) {
  const fetchMock = vi.fn(() =>
    Promise.resolve(Response.json(body, { status }))
  );

  vi.stubGlobal('fetch', fetchMock);

  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchTranscript', () => {
  it('posts the media url with a bearer token and returns the text', async () => {
    const fetchMock = mockResponse(200, { text: ' Hello world ' });

    await expect(fetchTranscript(MEDIA_URL, 'secret')).resolves.toEqual({
      status: 'success',
      text: 'Hello world',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://transcripts.lukemcdonald.com/api/transcripts',
      expect.objectContaining({
        body: JSON.stringify({ url: MEDIA_URL }),
        headers: expect.objectContaining({ Authorization: 'Bearer secret' }),
        method: 'POST',
      })
    );
  });

  it('returns the video title and description, trimmed', async () => {
    mockResponse(200, {
      description: ' Romans 8:28 ',
      text: 'Hello world',
      title: ' The Joy of the Lord ',
    });

    await expect(fetchTranscript(MEDIA_URL, 'secret')).resolves.toEqual({
      description: 'Romans 8:28',
      status: 'success',
      text: 'Hello world',
      title: 'The Joy of the Lord',
    });
  });

  it('drops a blank or non-string title and description', async () => {
    mockResponse(200, { description: 42, text: 'Hello world', title: '   ' });

    await expect(fetchTranscript(MEDIA_URL, 'secret')).resolves.toEqual({
      status: 'success',
      text: 'Hello world',
    });
  });

  it('cuts a long description to 2,000 characters', async () => {
    mockResponse(200, { description: 'a'.repeat(2500), text: 'Hello world' });

    const result = await fetchTranscript(MEDIA_URL, 'secret');

    expect(result).toMatchObject({ description: 'a'.repeat(2000) });
  });

  it('keeps the service error code and parses retryAfter', async () => {
    const retryAfter = '2026-12-01T00:00:00.000Z';

    mockResponse(429, { code: 'QUOTA_EXHAUSTED', message: 'x', retryAfter });

    await expect(fetchTranscript(MEDIA_URL, 'secret')).resolves.toMatchObject({
      errorCode: 'QUOTA_EXHAUSTED',
      retryAfter: Date.parse(retryAfter),
      status: 'failed',
    });
  });

  it('sends the job reference when resuming a job', async () => {
    const fetchMock = mockResponse(200, { text: 'Hello world' });

    await fetchTranscript(MEDIA_URL, 'secret', {
      confirm: true,
      jobId: 'job-1',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        body: JSON.stringify({ jobId: 'job-1', url: MEDIA_URL }),
      })
    );
  });

  it('asks the service to generate only when confirmed', async () => {
    const fetchMock = mockResponse(200, { text: 'Hello world' });

    await fetchTranscript(MEDIA_URL, 'secret', { confirm: true });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        body: JSON.stringify({ confirm: true, url: MEDIA_URL }),
      })
    );
  });

  it('returns a still-processing job as its own result, not a failure', async () => {
    const retryAfter = '2026-11-26T10:00:15.000Z';

    mockResponse(202, {
      code: 'PROCESSING',
      jobId: 'job-1',
      message: 'x',
      retryAfter,
    });

    await expect(fetchTranscript(MEDIA_URL, 'secret')).resolves.toEqual({
      jobId: 'job-1',
      mediaUrl: MEDIA_URL,
      retryAfter: Date.parse(retryAfter),
      status: 'processing',
    });
  });

  it('keeps an expired job reference as JOB_NOT_FOUND', async () => {
    mockResponse(404, { code: 'JOB_NOT_FOUND', message: 'x' });

    await expect(
      fetchTranscript(MEDIA_URL, 'secret', { jobId: 'old' })
    ).resolves.toEqual({
      errorCode: 'JOB_NOT_FOUND',
      message: expect.any(String),
      status: 'failed',
    });
  });

  it('maps auth, unknown, and network failures', async () => {
    await expect(fetchTranscript(MEDIA_URL, '')).resolves.toMatchObject({
      errorCode: 'PROVIDER_AUTH_FAILED',
    });

    mockResponse(401, null);
    await expect(fetchTranscript(MEDIA_URL, 'bad')).resolves.toMatchObject({
      errorCode: 'PROVIDER_AUTH_FAILED',
    });

    mockResponse(400, { code: 'INVALID_REQUEST', message: 'x' });
    await expect(fetchTranscript(MEDIA_URL, 'secret')).resolves.toMatchObject({
      errorCode: 'PROVIDER_ERROR',
    });

    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    await expect(fetchTranscript(MEDIA_URL, 'secret')).resolves.toMatchObject({
      errorCode: 'PROVIDER_ERROR',
    });
  });
});

describe('fetchTranscript for ministry pages', () => {
  const GTY_URL = 'https://www.gty.org/sermons/80-413/the-believers-ambition';
  const MP3_URL = 'https://cdn.gty.org/Audio%2FSermons%2F80_413.mp3';
  const TRANSCRIPT = Array.from({ length: 320 }, () => 'grace').join(' ');

  function mockPageThenApi(html: string) {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(html))
      .mockResolvedValueOnce(Response.json({ text: 'From API' }));

    vi.stubGlobal('fetch', fetchMock);

    return fetchMock;
  }

  function toApiBody(fetchMock: ReturnType<typeof vi.fn>) {
    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit];

    expect(url).toBe('https://transcripts.lukemcdonald.com/api/transcripts');

    return JSON.parse(init.body as string) as unknown;
  }

  it('returns the page transcript without calling the API', async () => {
    const fetchMock = mockPageThenApi(
      `<div class="expand--content hide"><p>${TRANSCRIPT}</p></div>`
    );

    await expect(fetchTranscript(GTY_URL, 'secret')).resolves.toEqual({
      status: 'success',
      text: TRANSCRIPT,
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('returns the page transcript even without an API token', async () => {
    mockPageThenApi(
      `<div class="expand--content hide"><p>${TRANSCRIPT}</p></div>`
    );

    await expect(fetchTranscript(GTY_URL, '')).resolves.toEqual({
      status: 'success',
      text: TRANSCRIPT,
    });
  });

  it('sends the API the YouTube video the page embeds', async () => {
    const fetchMock = mockPageThenApi(
      '<iframe src="https://www.youtube.com/embed/5TKDgXNPOrs"></iframe>'
    );

    await expect(
      fetchTranscript(
        'https://www.gracechurch.org/sermons/videos/1352',
        'secret'
      )
    ).resolves.toEqual({ status: 'success', text: 'From API' });
    expect(toApiBody(fetchMock)).toEqual({
      url: 'https://www.youtube.com/watch?v=5TKDgXNPOrs',
    });
  });

  it('sends the page mp3 with the job reference or the confirmation', async () => {
    const page = `<audio src="${MP3_URL}"></audio>`;
    const resumed = mockPageThenApi(page);

    await fetchTranscript(GTY_URL, 'secret', { jobId: 'job-1' });
    expect(toApiBody(resumed)).toEqual({ jobId: 'job-1', url: MP3_URL });

    const confirmed = mockPageThenApi(page);

    await fetchTranscript(GTY_URL, 'secret', { confirm: true });
    expect(toApiBody(confirmed)).toEqual({ confirm: true, url: MP3_URL });
  });

  it('names the page mp3 in a still-processing reply, so a resume skips the page', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response(`<audio src="${MP3_URL}"></audio>`))
        .mockResolvedValueOnce(
          Response.json({ code: 'PROCESSING', jobId: 'job-1' }, { status: 202 })
        )
    );

    await expect(fetchTranscript(GTY_URL, 'secret')).resolves.toMatchObject({
      jobId: 'job-1',
      mediaUrl: MP3_URL,
      status: 'processing',
    });
  });

  it('fails with NO_TRANSCRIPT when the page has nothing, without calling the API', async () => {
    const fetchMock = mockPageThenApi('<p>Page moved.</p>');

    await expect(fetchTranscript(GTY_URL, 'secret')).resolves.toEqual({
      errorCode: 'NO_TRANSCRIPT',
      message: 'No transcript is available for this talk.',
      status: 'failed',
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('sends any other page URL to the API unchanged', async () => {
    const url = 'https://www.desiringgod.org/messages/the-glory-of-god';
    const fetchMock = mockResponse(200, { text: 'Hello world' });

    await fetchTranscript(url, 'secret');

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ body: JSON.stringify({ url }) })
    );
  });
});

describe('fetchTranscript cost replies', () => {
  const creditsResetAt = '2026-12-01T00:00:00.000Z';

  it('keeps a needs-confirmation reply and its cost without a cooldown', async () => {
    mockResponse(402, {
      code: 'NEEDS_CONFIRMATION',
      cost: {
        creditsLeft: 100,
        creditsResetAt,
        durationSeconds: 2520,
        estimatedCredits: 42,
      },
      message: 'Call again with confirm set to true.',
    });

    const result = await fetchTranscript(MEDIA_URL, 'secret');

    expect(result).toMatchObject({
      cost: {
        creditsLeft: 100,
        creditsResetAt: Date.parse(creditsResetAt),
        durationSeconds: 2520,
        estimatedCredits: 42,
      },
      errorCode: 'NEEDS_CONFIRMATION',
      status: 'failed',
    });
    expect(result).not.toHaveProperty('retryAfter');
    expect(result).not.toMatchObject({
      message: expect.stringContaining('confirm'),
    });
  });

  it('treats a needs-confirmation estimate over the credits left as over budget', async () => {
    mockResponse(402, {
      code: 'NEEDS_CONFIRMATION',
      cost: { creditsLeft: 30, creditsResetAt, estimatedCredits: 84 },
    });

    await expect(fetchTranscript(MEDIA_URL, 'secret')).resolves.toMatchObject({
      errorCode: 'OVER_BUDGET',
      retryAfter: Date.parse(creditsResetAt),
    });
  });

  it('cools an over-budget reply down until the credits reset', async () => {
    mockResponse(402, {
      code: 'OVER_BUDGET',
      cost: { creditsLeft: 30, creditsResetAt, estimatedCredits: 84 },
    });

    await expect(fetchTranscript(MEDIA_URL, 'secret')).resolves.toMatchObject({
      errorCode: 'OVER_BUDGET',
      retryAfter: Date.parse(creditsResetAt),
    });
  });

  it('keeps an unknown cost as needs confirmation', async () => {
    mockResponse(402, {
      code: 'NEEDS_CONFIRMATION',
      cost: { creditsLeft: 100, creditsResetAt },
    });

    await expect(fetchTranscript(MEDIA_URL, 'secret')).resolves.toMatchObject({
      cost: { creditsLeft: 100, creditsResetAt: Date.parse(creditsResetAt) },
      errorCode: 'NEEDS_CONFIRMATION',
    });
  });

  it('drops cost fields it cannot trust', async () => {
    mockResponse(402, {
      code: 'NEEDS_CONFIRMATION',
      cost: { creditsLeft: 'lots', creditsResetAt, estimatedCredits: 42 },
    });

    const partial = await fetchTranscript(MEDIA_URL, 'secret');

    expect(partial).toMatchObject({
      cost: { estimatedCredits: 42 },
      errorCode: 'NEEDS_CONFIRMATION',
    });
    expect(partial).not.toHaveProperty('cost.creditsLeft');

    mockResponse(402, {
      code: 'NEEDS_CONFIRMATION',
      cost: { creditsLeft: 100, creditsResetAt: 'soon', estimatedCredits: 42 },
    });

    const dropped = await fetchTranscript(MEDIA_URL, 'secret');

    expect(dropped).toMatchObject({ errorCode: 'NEEDS_CONFIRMATION' });
    expect(dropped).not.toHaveProperty('cost');
  });
});

describe('toGenerateTranscriptEnsureFailure', () => {
  it('keeps out of credits as a retryable upstream error', async () => {
    mockResponse(402, { code: 'QUOTA_EXCEEDED' });

    const result = await fetchTranscript(MEDIA_URL, 'secret');

    if (result.status !== 'failed') {
      throw new Error('expected a failed fetch');
    }

    expect(result.errorCode).toBe('QUOTA_EXCEEDED');
    expect(toGenerateTranscriptEnsureFailure(result)).toEqual({
      errorCode: 'UPSTREAM_ERROR',
      message: 'The transcript service is out of transcription credits.',
    });
  });

  it('points a talk waiting on the cost to the Transcript tab', () => {
    expect(
      toGenerateTranscriptEnsureFailure({
        errorCode: 'NEEDS_CONFIRMATION',
        message: 'Needs confirmation.',
        status: 'failed',
      })
    ).toEqual({
      errorCode: 'UPSTREAM_ERROR',
      message: TRANSCRIPT_CONFIRM_COST_MESSAGE,
    });
    expect(
      toGenerateTranscriptEnsureFailure({
        errorCode: 'OVER_BUDGET',
        message: 'Over budget.',
        status: 'failed',
      })
    ).toEqual({
      errorCode: 'UPSTREAM_ERROR',
      message: TRANSCRIPT_OVER_BUDGET_MESSAGE,
    });
  });

  it('treats an unsupported media URL as having no transcript source', async () => {
    mockResponse(422, { code: 'UNSUPPORTED_URL' });

    const result = await fetchTranscript('https://example.com/talk', 'secret');

    if (result.status !== 'failed') {
      throw new Error('expected a failed fetch');
    }

    expect(result.errorCode).toBe('UNSUPPORTED_URL');
    expect(toGenerateTranscriptEnsureFailure(result)).toEqual({
      errorCode: 'NO_TRANSCRIPT_SOURCE',
      message: NO_TRANSCRIPT_SOURCE_MESSAGE,
    });
  });
});

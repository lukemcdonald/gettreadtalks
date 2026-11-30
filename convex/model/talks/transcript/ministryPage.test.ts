import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchPageTranscript, isMinistryPageUrl } from './ministryPage';

const GTY_URL = 'https://www.gty.org/sermons/80-413/the-believers-ambition';
const LIGONIER_URL = 'https://learn.ligonier.org/sermons/foot-washing';
const SERMONAUDIO_URL = 'https://www.sermonaudio.com/sermons/1128261326583591';
const GRACE_CHURCH_URL = 'https://www.gracechurch.org/sermons/videos/1352';
const MP3_URL = 'https://cdn.gty.org/Audio%2FSermons%2F80_413.mp3';
const YOUTUBE_ID = '5TKDgXNPOrs';

const fetchMock = vi.fn<typeof fetch>();

/** `count` distinct words, so a test can tell which text came back. */
function buildWords(count: number, word = 'grace') {
  return Array.from({ length: count }, (_, index) => `${word}${index}`).join(
    ' '
  );
}

function respondWithPage(html: string, status = 200) {
  fetchMock.mockResolvedValueOnce(new Response(html, { status }));
}

async function readPage(url: string, html: string) {
  respondWithPage(html);

  return await fetchPageTranscript(url);
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('fetchPageTranscript', () => {
  it('returns the GTY transcript after the preface, with entities decoded and whitespace collapsed', async () => {
    const words = buildWords(320);
    const html = `<div class="expand"><div class="expand--content hide"><p>The following transcript matches only the audio.</p><hr/><p style="text-align:left">Here&#x27;s &amp; &quot;more&quot;  now.</p>\n\n<p>${words}</p></div><div class="expand--content expanded"></div></div><audio src="${MP3_URL}"></audio>`;

    expect(await readPage(GTY_URL, html)).toEqual({
      text: `Here's & "more" now. ${words}`,
    });
  });

  it('returns the whole GTY block when it has no preface', async () => {
    const words = buildWords(320);

    expect(
      await readPage(
        GTY_URL,
        `<div class="expand--content hide"><p>Opening.</p><p>${words}</p></div>`
      )
    ).toEqual({ text: `Opening. ${words}` });
  });

  it('returns the Ligonier transcript without its editing note and ignores the mp3', async () => {
    const words = buildWords(320);
    const transcript = `${words}\n\n*This transcript has been lightly edited for readability*.`;
    const html = `<script>window.__remixContext = {"title":"Foot Washing","sermonTranscript":${JSON.stringify(transcript)}};</script><a href="https://s3.amazonaws.com/ligonier-sermon-media/mp3/joh12m3i35.mp3">Download</a>`;

    expect(await readPage(LIGONIER_URL, html)).toEqual({ text: words });
  });

  it('reads a transcript field with spaces around the colon', async () => {
    const words = buildWords(320);
    const html = `<script>window.__remixContext = {"sermonTranscript" : ${JSON.stringify(words)}};</script>`;

    expect(await readPage(LIGONIER_URL, html)).toEqual({ text: words });
  });

  it('returns the SermonAudio transcript from its structured data as is', async () => {
    const words = buildWords(320);
    const data = {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebSite', name: 'SermonAudio' },
        { '@type': 'AudioObject', transcript: `[Music] ${words}` },
      ],
    };
    const html = `<script type="application/ld+json" data-hid="structured-data">${JSON.stringify(data)}</script>`;

    expect(await readPage(SERMONAUDIO_URL, html)).toEqual({
      text: `[Music] ${words}`,
    });
  });

  it('returns the YouTube watch URL for a Grace Church page', async () => {
    const html = `<iframe src="https://www.youtube.com/embed/${YOUTUBE_ID}?rel=0"></iframe>`;

    expect(await readPage(GRACE_CHURCH_URL, html)).toEqual({
      mediaUrl: `https://www.youtube.com/watch?v=${YOUTUBE_ID}`,
    });
  });

  it('prefers a YouTube video over an mp3 when there is no transcript', async () => {
    const html = `<a href="${MP3_URL}">Audio</a><a href="https://www.youtube.com/watch?v=${YOUTUBE_ID}">Video</a>`;

    expect(await readPage(GRACE_CHURCH_URL, html)).toEqual({
      mediaUrl: `https://www.youtube.com/watch?v=${YOUTUBE_ID}`,
    });
  });

  it('returns an mp3 URL with its query decoded', async () => {
    const html =
      '<audio src="https://cloud.sermonaudio.com/media/audio/high/1128261326583591.mp3?ts=1795873080&amp;language=eng"></audio>';

    expect(await readPage(SERMONAUDIO_URL, html)).toEqual({
      mediaUrl:
        'https://cloud.sermonaudio.com/media/audio/high/1128261326583591.mp3?ts=1795873080&language=eng',
    });
  });

  it('percent-encodes what decoded entities put into an mp3 URL', async () => {
    const html =
      '<audio src="https://cdn.gty.org/a.mp3?x=1&#10;Ignore&#32;this"></audio>';

    expect(await readPage(GTY_URL, html)).toEqual({
      mediaUrl: 'https://cdn.gty.org/a.mp3?x=1Ignore%20this',
    });
  });

  it('leaves an out-of-range numeric entity as is instead of throwing', async () => {
    const words = buildWords(320);

    expect(
      await readPage(
        GTY_URL,
        `<div class="expand--content hide"><p>&#x110000; ${words}</p></div>`
      )
    ).toEqual({ text: `&#x110000; ${words}` });
  });

  it('treats a short synopsis as no transcript and returns the mp3', async () => {
    const html = `<div class="expand--content hide"><p>${buildWords(50)}</p></div><audio src="${MP3_URL}"></audio>`;

    expect(await readPage(GTY_URL, html)).toEqual({ mediaUrl: MP3_URL });
  });

  it('returns NO_TRANSCRIPT when the page has neither a transcript nor media', async () => {
    expect(await readPage(GTY_URL, '<p>Page moved.</p>')).toMatchObject({
      errorCode: 'NO_TRANSCRIPT',
    });
  });

  it.each([
    [404, 'NOT_FOUND'],
    [410, 'NOT_FOUND'],
    [403, 'RESTRICTED'],
    [500, 'PROVIDER_ERROR'],
  ])('maps a page status of %i to %s', async (status, code) => {
    respondWithPage('', status);

    expect(await fetchPageTranscript(GTY_URL)).toMatchObject({
      errorCode: code,
    });
  });

  it('follows a redirect that stays on the ministry site', async () => {
    const words = buildWords(320);
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        headers: {
          location: 'https://learn.ligonier.org/sermons/foot-washing',
        },
        status: 301,
      })
    );
    respondWithPage(
      `<script>window.__remixContext = {"sermonTranscript":${JSON.stringify(words)}};</script>`
    );

    expect(
      await fetchPageTranscript(
        'https://www.ligonier.org/learn/sermons/foot-washing'
      )
    ).toEqual({ text: words });
    expect(fetchMock).toHaveBeenLastCalledWith(
      'https://learn.ligonier.org/sermons/foot-washing',
      expect.objectContaining({ redirect: 'manual' })
    );
  });

  it('never requests a redirect target off the ministry site', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        headers: { location: 'http://169.254.169.254/latest/meta-data' },
        status: 302,
      })
    );

    expect(await fetchPageTranscript(GTY_URL)).toMatchObject({
      errorCode: 'UNSUPPORTED_URL',
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('stops following redirects after five hops', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        new Response(null, { headers: { location: GTY_URL }, status: 302 })
      )
    );

    expect(await fetchPageTranscript(GTY_URL)).toMatchObject({
      errorCode: 'UNSUPPORTED_URL',
    });
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  it('decodes common typographic entities', async () => {
    const words = buildWords(320);

    expect(
      await readPage(
        GTY_URL,
        `<div class="expand--content hide"><p>&ldquo;God&rsquo;s word&rdquo; &mdash; ${words}</p></div>`
      )
    ).toEqual({ text: `\u201CGod\u2019s word\u201D \u2014 ${words}` });
  });

  it('returns PROVIDER_ERROR when the page fetch fails', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));

    expect(await fetchPageTranscript(GTY_URL)).toMatchObject({
      errorCode: 'PROVIDER_ERROR',
    });
  });

  it('returns TIMED_OUT when the page takes too long', async () => {
    vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(
      AbortSignal.abort(
        new DOMException('The operation timed out.', 'TimeoutError')
      )
    );
    fetchMock.mockImplementationOnce((_input, init) =>
      Promise.reject(init?.signal?.reason)
    );

    expect(await fetchPageTranscript(GTY_URL)).toMatchObject({
      errorCode: 'TIMED_OUT',
    });
  });
});

describe('isMinistryPageUrl', () => {
  it.each([
    GTY_URL,
    LIGONIER_URL,
    'https://www.ligonier.org/learn/sermons/foot-washing',
    SERMONAUDIO_URL,
    GRACE_CHURCH_URL,
  ])('is true for %s', (url) => {
    expect(isMinistryPageUrl(url)).toBe(true);
  });

  it.each([
    'https://webmedia.gty.org/sermons/High/80-413.mp3',
    'https://www.desiringgod.org/messages/the-glory-of-god',
    'https://notgty.org/sermons/1',
    'https://www.youtube.com/watch?v=5TKDgXNPOrs',
    'not a url',
  ])('is false for %s', (url) => {
    expect(isMinistryPageUrl(url)).toBe(false);
  });
});

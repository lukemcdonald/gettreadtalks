import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchYouTubeTitle } from './oembed';

function stubFetch(response: Response | Error) {
  const fetchMock = vi.fn(() =>
    response instanceof Error
      ? Promise.reject(response)
      : Promise.resolve(response)
  );

  vi.stubGlobal('fetch', fetchMock);

  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchYouTubeTitle', () => {
  it('returns the trimmed title from a public video', async () => {
    const fetchMock = stubFetch(Response.json({ title: '  Grace Alone  ' }));

    await expect(fetchYouTubeTitle('abc123DEF45')).resolves.toEqual({
      status: 'found',
      title: 'Grace Alone',
    });

    const requested = new URL(String(fetchMock.mock.calls[0]?.at(0)));

    expect(requested.origin).toBe('https://www.youtube.com');
    expect(requested.searchParams.get('url')).toBe(
      'https://www.youtube.com/watch?v=abc123DEF45'
    );
  });

  it.each([400, 401, 403, 404])(
    'returns unavailable for a %i private or removed video',
    async (status) => {
      stubFetch(new Response('Unauthorized', { status }));

      await expect(fetchYouTubeTitle('abc123DEF45')).resolves.toEqual({
        status: 'unavailable',
      });
    }
  );

  it('returns failed when YouTube rate limits the request', async () => {
    stubFetch(new Response('Too Many Requests', { status: 429 }));

    await expect(fetchYouTubeTitle('abc123DEF45')).resolves.toEqual({
      status: 'failed',
    });
  });

  it('returns failed on a network error or timeout', async () => {
    stubFetch(new DOMException('The operation timed out.', 'TimeoutError'));

    await expect(fetchYouTubeTitle('abc123DEF45')).resolves.toEqual({
      status: 'failed',
    });
  });

  it('returns unavailable when the response has no title', async () => {
    stubFetch(Response.json({ author_name: 'Grace Church' }));

    await expect(fetchYouTubeTitle('abc123DEF45')).resolves.toEqual({
      status: 'unavailable',
    });
  });
});

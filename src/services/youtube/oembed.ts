const OEMBED_ENDPOINT = 'https://www.youtube.com/oembed';
const TIMEOUT_MS = 5000;
const UNAVAILABLE_STATUSES = new Set([400, 401, 403, 404]);

export type YouTubeTitleResult =
  | { status: 'failed' | 'unavailable' }
  | { status: 'found'; title: string };

export async function fetchYouTubeTitle(
  videoId: string
): Promise<YouTubeTitleResult> {
  const query = new URLSearchParams({
    format: 'json',
    url: `https://www.youtube.com/watch?v=${videoId}`,
  });

  try {
    const response = await fetch(`${OEMBED_ENDPOINT}?${query}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    // oEmbed answers 401 for private videos and 404 for removed or bad ids.
    if (UNAVAILABLE_STATUSES.has(response.status)) {
      return { status: 'unavailable' };
    }

    if (!response.ok) {
      return { status: 'failed' };
    }

    const data: { title?: unknown } = await response.json();
    const title = typeof data.title === 'string' ? data.title.trim() : '';

    return title ? { status: 'found', title } : { status: 'unavailable' };
  } catch {
    return { status: 'failed' };
  }
}

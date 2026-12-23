import type { TranscriptFetchErrorCode } from '../validators';

const PAGE_TIMEOUT_MS = 15_000;
const MIN_TRANSCRIPT_WORDS = 300;
const MAX_REDIRECTS = 5;
/** Some sites refuse requests that do not look like a browser. */
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

const MEDIA_FILE_PATH =
  /\.(?:aac|flac|m4a|m4v|mkv|mov|mp3|mp4|ogg|opus|wav|webm)$/iu;
const PAGE_STATUS_CODES = new Map<number, TranscriptFetchErrorCode>([
  [403, 'RESTRICTED'],
  [404, 'NOT_FOUND'],
  [410, 'NOT_FOUND'],
]);
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

const ENTITIES: Record<string, string> = {
  amp: '&',
  apos: "'",
  gt: '>',
  hellip: '…',
  ldquo: '“',
  lsquo: '‘',
  lt: '<',
  mdash: '—',
  nbsp: ' ',
  ndash: '–',
  quot: '"',
  rdquo: '”',
  rsquo: '’',
};

const GTY_TRANSCRIPT =
  /<div class="expand--content[^"]*">(?<block>[\s\S]*?)<\/div>/u;
const LD_JSON =
  /<script[^>]*type="application\/ld\+json"[^>]*>(?<data>[\s\S]*?)<\/script>/gu;
const LIGONIER_EDIT_NOTE =
  /\s*\*?This transcript has been lightly edited for readability\*?\.?$/u;
const MP3_URL = /https?:\/\/[^\s"'<>\\]+\.mp3(?:\?[^\s"'<>\\]*)?/iu;
const YOUTUBE_ID =
  /youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=)(?<id>[\w-]{11})/u;

type PageTranscriptResult =
  | { errorCode: TranscriptFetchErrorCode }
  | { mediaUrl: string }
  | { text: string };

function parseUrl(value: string, base?: string) {
  try {
    return new URL(value, base);
  } catch {
    return null;
  }
}

function toDecodedEntities(text: string) {
  return text.replaceAll(
    /&(?:#(?<decimal>\d+)|#x(?<hex>[\da-f]+)|(?<name>[a-z]+));/giu,
    (entity, decimal?: string, hex?: string, name?: string) => {
      if (decimal || hex) {
        const codePoint = decimal
          ? Number(decimal)
          : Number.parseInt(hex ?? '', 16);

        return codePoint <= 0x10_ff_ff
          ? String.fromCodePoint(codePoint)
          : entity;
      }

      return ENTITIES[name?.toLowerCase() ?? ''] ?? entity;
    }
  );
}

function toPlainText(html: string) {
  return toDecodedEntities(html.replaceAll(/<[^>]*>/gu, ' '))
    .replaceAll(/\s+/gu, ' ')
    .trim();
}

function toJsonStringField(source: string, field: string) {
  const match = new RegExp(
    `"${field}"\\s*:\\s*(?<value>"(?:[^"\\\\]|\\\\.)*")`,
    'u'
  ).exec(source);

  try {
    const value = match?.groups?.value;

    return value ? (JSON.parse(value) as string) : null;
  } catch {
    return null;
  }
}

/** The text before an `<hr/>` explains which recording the transcript matches. */
function toGtyTranscript(html: string) {
  const block = GTY_TRANSCRIPT.exec(html)?.groups?.block;

  if (!block) {
    return null;
  }

  const rule = block.search(/<hr\b/iu);

  return toPlainText(rule === -1 ? block : block.slice(rule));
}

function toLigonierTranscript(html: string) {
  const transcript = toJsonStringField(html, 'sermonTranscript');

  return transcript
    ? toPlainText(transcript).replace(LIGONIER_EDIT_NOTE, '')
    : null;
}

function toSermonAudioTranscript(html: string) {
  for (const { groups } of html.matchAll(LD_JSON)) {
    const transcript = toJsonStringField(groups?.data ?? '', 'transcript');

    if (transcript) {
      return toPlainText(transcript);
    }
  }

  return null;
}

const TRANSCRIPT_READERS: Record<string, (html: string) => string | null> = {
  'gracechurch.org': () => null,
  'gty.org': toGtyTranscript,
  'ligonier.org': toLigonierTranscript,
  'sermonaudio.com': toSermonAudioTranscript,
};

function toTranscriptReader(url: string) {
  const parsed = parseUrl(url);

  if (!parsed || MEDIA_FILE_PATH.test(parsed.pathname)) {
    return null;
  }

  const host = parsed.hostname;
  const site = Object.keys(TRANSCRIPT_READERS).find(
    (name) => host === name || host.endsWith(`.${name}`)
  );

  return site ? TRANSCRIPT_READERS[site] : null;
}

/** YouTube first, as its captions may be free. */
function toMediaUrl(html: string) {
  const youtubeId = YOUTUBE_ID.exec(html)?.groups?.id;

  if (youtubeId) {
    return `https://www.youtube.com/watch?v=${youtubeId}`;
  }

  const mp3 = MP3_URL.exec(html)?.[0];
  const parsed = mp3 ? parseUrl(toDecodedEntities(mp3)) : null;

  return parsed && (parsed.protocol === 'http:' || parsed.protocol === 'https:')
    ? parsed.href
    : null;
}

/** Follows redirects by hand so a hop off the ministry sites is never requested. Null means a hop was refused. */
async function fetchPage(
  url: string,
  signal: AbortSignal,
  redirectsLeft = MAX_REDIRECTS
): Promise<Response | null> {
  const response = await fetch(url, {
    headers: { 'user-agent': USER_AGENT },
    redirect: 'manual',
    signal,
  });
  const location = response.headers.get('location');

  if (!(REDIRECT_STATUSES.has(response.status) && location)) {
    return response;
  }

  await response.body?.cancel();
  const next = parseUrl(location, url)?.href;

  return next && redirectsLeft > 0 && isMinistryPageUrl(next)
    ? await fetchPage(next, signal, redirectsLeft - 1)
    : null;
}

/** A talk page on a ministry site whose transcript or media this reader can find. A direct media file is not a page. */
export function isMinistryPageUrl(url: string) {
  return toTranscriptReader(url) !== null;
}

/** The publisher's transcript from a ministry page, or else the media the page links to. */
export async function fetchPageTranscript(
  url: string,
  { timeoutMs = PAGE_TIMEOUT_MS }: { timeoutMs?: number } = {}
): Promise<PageTranscriptResult> {
  const readTranscript = toTranscriptReader(url);

  if (!readTranscript) {
    return { errorCode: 'UNSUPPORTED_URL' };
  }

  let html: string;

  try {
    const response = await fetchPage(url, AbortSignal.timeout(timeoutMs));

    if (!response) {
      return { errorCode: 'UNSUPPORTED_URL' };
    }

    if (!response.ok) {
      await response.body?.cancel();

      return {
        errorCode: PAGE_STATUS_CODES.get(response.status) ?? 'PROVIDER_ERROR',
      };
    }

    html = await response.text();
  } catch (error) {
    return {
      errorCode:
        error instanceof DOMException && error.name === 'TimeoutError'
          ? 'TIMED_OUT'
          : 'PROVIDER_ERROR',
    };
  }

  const text = readTranscript(html);

  if (text && text.split(' ').length >= MIN_TRANSCRIPT_WORDS) {
    return { text };
  }

  const mediaUrl = toMediaUrl(html);

  return mediaUrl ? { mediaUrl } : { errorCode: 'NO_TRANSCRIPT' };
}

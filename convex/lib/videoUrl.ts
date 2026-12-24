import getVideoIdFromUrl from 'get-video-id';

const YOUTUBE_ID = /^[\w-]{11}$/u;

interface VideoId {
  id: string;
  service: 'vimeo' | 'youtube';
}

export function getVideoId(url: string): VideoId | null {
  if (!url) {
    return null;
  }

  const { id, service } = getVideoIdFromUrl(url);

  if (!id || (service !== 'vimeo' && service !== 'youtube')) {
    return null;
  }

  return { id, service };
}

function getYouTubeId(url: string) {
  const video = getVideoId(url);

  return video?.service === 'youtube' && YOUTUBE_ID.test(video.id)
    ? video.id
    : null;
}

function buildYouTubeWatchUrl(id: string) {
  return `https://www.youtube.com/watch?v=${id}`;
}

/** Drops tracking from YouTube links. Other links can need every part, such as Vimeo's unlisted hash. */
export function normalizeMediaUrl(url: string) {
  const mediaUrl = url.trim();
  const id = getYouTubeId(mediaUrl);

  return id ? buildYouTubeWatchUrl(id) : mediaUrl;
}

/** Lists the ways a talk may already store this link, for exact index lookups. */
export function listMediaUrlForms(url: string) {
  const mediaUrl = url.trim();
  const id = getYouTubeId(mediaUrl);

  if (!id) {
    return [mediaUrl];
  }

  return [
    ...new Set([
      mediaUrl,
      buildYouTubeWatchUrl(id),
      `https://youtu.be/${id}`,
      `https://www.youtube.com/live/${id}`,
    ]),
  ];
}

/** Any http(s) URL is a candidate; the transcripts service decides support. */
export function hasTalkTranscriptSource(mediaUrl: string) {
  try {
    const { protocol } = new URL(mediaUrl.trim());

    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

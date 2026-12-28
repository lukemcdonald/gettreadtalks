import { getVideoId } from '@/convex/lib/videoUrl';

type MediaType =
  | { type: 'audio'; src: string }
  | { type: 'unknown'; href: string }
  | { type: 'video'; src: string }
  | { type: 'vimeo'; id: string }
  | { type: 'youtube'; id: string };

const AUDIO_REGEX = /\.(?<format>mp3|wav|ogg|m4a|aac)(?<query>\?|$)/iu;
const VIDEO_REGEX = /\.(?<format>mp4|webm|ogv|mov)(?<query>\?|$)/iu;

export function getVideoThumbnail(url?: string) {
  if (!url) {
    return null;
  }

  const video = getVideoId(url);

  if (video?.service === 'youtube') {
    return `https://img.youtube.com/vi/${video.id}/hqdefault.jpg`;
  }

  if (video?.service === 'vimeo') {
    return `https://vumbnail.com/${video.id}.jpg`;
  }

  return null;
}

export function detectMediaType(url: string): MediaType {
  const video = getVideoId(url);

  if (video?.service === 'youtube') {
    return { id: video.id, type: 'youtube' };
  }

  if (video?.service === 'vimeo') {
    return { id: video.id, type: 'vimeo' };
  }

  if (VIDEO_REGEX.test(url)) {
    return { src: url, type: 'video' };
  }

  if (AUDIO_REGEX.test(url)) {
    return { src: url, type: 'audio' };
  }

  return { href: url, type: 'unknown' };
}

export function isVideoMediaType(url?: string): boolean {
  if (!url) {
    return false;
  }

  return ['video', 'vimeo', 'youtube'].includes(detectMediaType(url).type);
}

export function getVideoOpenGraphType(url?: string) {
  if (isVideoMediaType(url)) {
    return 'video.other' as const;
  }
}

export function buildMediaJsonLd(
  url: string | undefined,
  options: { thumbnailUrl: string }
) {
  if (!url) {
    return;
  }

  const media = detectMediaType(url);
  const thumbnailUrl = [getVideoThumbnail(url), options.thumbnailUrl].filter(
    (thumbnail) => thumbnail !== null
  );

  if (media.type === 'youtube') {
    return {
      '@type': 'VideoObject' as const,
      embedUrl: `https://www.youtube.com/embed/${media.id}`,
      thumbnailUrl,
    };
  }

  if (media.type === 'vimeo') {
    return {
      '@type': 'VideoObject' as const,
      embedUrl: `https://player.vimeo.com/video/${media.id}`,
      thumbnailUrl,
    };
  }

  if (media.type === 'video') {
    return {
      '@type': 'VideoObject' as const,
      contentUrl: media.src,
      thumbnailUrl,
    };
  }

  if (media.type === 'audio') {
    return {
      '@type': 'AudioObject' as const,
      contentUrl: media.src,
    };
  }
}

export function preferItemsWithVideoThumbnails<T extends { mediaUrl?: string }>(
  items: T[]
): T[] {
  const withThumbnails = items.filter(
    (item) => getVideoThumbnail(item.mediaUrl) !== null
  );

  if (withThumbnails.length > 0) {
    return withThumbnails;
  }

  return items;
}

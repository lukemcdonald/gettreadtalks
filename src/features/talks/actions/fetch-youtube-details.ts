'use server';

import 'server-only';
import { getVideoId } from '@/convex/lib/videoUrl';
import { requireAdminUser } from '@/services/auth/server';
import { fetchYouTubeTitle } from '@/services/youtube/oembed';

const FAILURE_MESSAGE = {
  failed: 'Could not reach YouTube. Enter the title by hand.',
  unavailable: 'This video is private or unavailable. Enter the title by hand.',
} as const;

export type YouTubeDetailsResult =
  | { message: string; status: 'failed' }
  | { status: 'found'; title: string };

export async function fetchYouTubeDetailsAction(
  mediaUrl: unknown
): Promise<YouTubeDetailsResult> {
  await requireAdminUser();

  const video =
    typeof mediaUrl === 'string' ? getVideoId(mediaUrl.trim()) : null;

  if (video?.service !== 'youtube') {
    return {
      message: 'Only YouTube links can fill in the title.',
      status: 'failed',
    };
  }

  const result = await fetchYouTubeTitle(video.id);

  if (result.status === 'found') {
    return result;
  }

  return { message: FAILURE_MESSAGE[result.status], status: 'failed' };
}

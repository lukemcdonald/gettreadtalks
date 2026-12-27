import type { Clip } from '@/features/clips/types';

export function buildClipPath(clip: Pick<Clip, 'slug'>) {
  return `/clips/${clip.slug}`;
}

export function buildClipsPath() {
  return '/clips';
}

/** The clips to list below the featured card. */
export function getClipsBesideFeatured<T extends Pick<Clip, '_id'>>(
  clips: T[],
  featuredClip: T
) {
  return clips.filter((clip) => clip._id !== featuredClip._id);
}

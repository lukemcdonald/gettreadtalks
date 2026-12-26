import { mutations, queries } from './model/clips';

export const {
  getClip,
  getClipBySlug,
  listAllClips,
  listClipSlugs,
  listClips,
} = queries;

export const {
  createClip,
  destroyClip,
  publishClip,
  unpublishClip,
  updateClip,
} = mutations;

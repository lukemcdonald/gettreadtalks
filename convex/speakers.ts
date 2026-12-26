import { mutations, queries } from './model/speakers';

export const {
  getSpeaker,
  getSpeakerBySlug,
  listAllSpeakers,
  listFeaturedSpeakers,
  listSpeakerSlugs,
  listSpeakers,
} = queries;

export const { createSpeaker, destroySpeaker, updateSpeaker } = mutations;

'use cache';

import { fetchQuery } from 'convex/nextjs';
import { cacheLife, cacheTag } from 'next/cache';

import { api } from '@/convex/_generated/api';

export async function loadSpeakerBySlug(slug: string) {
  cacheLife('hours');
  cacheTag('speakers');

  return await fetchQuery(api.speakers.getSpeakerBySlug, { slug });
}

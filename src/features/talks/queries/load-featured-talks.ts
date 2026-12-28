'use cache';

import { fetchQuery } from 'convex/nextjs';
import { cacheLife, cacheTag } from 'next/cache';

import { api } from '@/convex/_generated/api';
import { getTimeSeed } from '@/convex/lib/rotateContent';

export async function loadFeaturedTalks() {
  cacheLife('hours');
  cacheTag('talks');

  return await fetchQuery(api.talks.listFeaturedTalksWithSpeakers, {
    limit: 6,
    seed: getTimeSeed('daily'),
  });
}

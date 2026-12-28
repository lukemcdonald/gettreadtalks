'use cache';

import { fetchQuery } from 'convex/nextjs';
import { cacheLife, cacheTag } from 'next/cache';

import { api } from '@/convex/_generated/api';
import { getTimeSeed } from '@/convex/lib/rotateContent';

export async function loadFeaturedSpeakers() {
  cacheLife('hours');
  cacheTag('speakers');

  return await fetchQuery(api.speakers.listFeaturedSpeakers, {
    limit: 6,
    seed: getTimeSeed('daily'),
  });
}

'use cache';

import { fetchQuery } from 'convex/nextjs';
import { cacheLife, cacheTag } from 'next/cache';

import { api } from '@/convex/_generated/api';

export async function loadTopicsWithTalks() {
  cacheLife('hours');
  cacheTag('topics');

  return await fetchQuery(api.topics.listTopicsWithTalks, {
    talksPerTopic: 4,
  });
}

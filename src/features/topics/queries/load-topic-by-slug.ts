'use cache';

import { fetchQuery } from 'convex/nextjs';
import { cacheLife, cacheTag } from 'next/cache';

import { api } from '@/convex/_generated/api';

interface GetTopicBySlugProps {
  cursor?: string;
  search?: string;
  slug: string;
}

export async function loadTopicBySlug({
  cursor,
  search,
  slug,
}: GetTopicBySlugProps) {
  cacheLife('hours');
  cacheTag('topics');

  const result = await fetchQuery(api.topics.getTopicBySlug, {
    paginationOpts: { cursor: cursor ?? null, numItems: 50 },
    search,
    slug,
  });

  if (!result) {
    return null;
  }

  return {
    continueCursor: result.continueCursor,
    isDone: result.isDone,
    talks: result.page,
    topic: result.topic,
    totalTalks: result.totalTalks,
  };
}

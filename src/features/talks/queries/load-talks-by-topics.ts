'use cache';

import type { TalkId } from '@/features/talks/types';
import type { TopicId } from '@/features/topics/types';

import { fetchQuery } from 'convex/nextjs';
import { cacheLife, cacheTag } from 'next/cache';

import { api } from '@/convex/_generated/api';
import { getTimeSeed } from '@/convex/lib/rotateContent';

export async function loadTalksByTopics(
  topicIds: TopicId[],
  excludeTalkIds: TalkId[]
) {
  cacheLife('hours');
  cacheTag('talks');

  if (topicIds.length === 0) {
    return [];
  }

  return await fetchQuery(api.talks.listTalksByTopics, {
    excludeTalkIds,
    seed: getTimeSeed('daily'),
    topicIds,
  });
}

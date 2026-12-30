import type { Speaker } from '@/features/speakers/types';
import type { Talk } from '@/features/talks/types';

import { buildSpeakerPath, getSpeakerName } from '@/features/speakers/utils';
import { buildTalkPath } from '@/features/talks/utils';
import { buildAbsoluteUrl } from '@/lib/entities/paths';

export type SpeakerRecord = Pick<
  Speaker,
  'firstName' | 'lastName' | 'ministry' | 'slug'
>;

export type TalkRecord = Pick<
  Talk,
  'format' | 'publishedAt' | 'scripture' | 'slug' | 'title'
> & { topicSlugs?: string[] };

export function toIsoDate(timestamp?: number) {
  if (!timestamp) {
    return;
  }

  return new Date(timestamp).toISOString();
}

export function toSpeakerResult(speaker: SpeakerRecord) {
  return {
    ministry: speaker.ministry,
    name: getSpeakerName(speaker),
    slug: speaker.slug,
    url: buildAbsoluteUrl(buildSpeakerPath(speaker)),
  };
}

export function toTalkResult(talk: TalkRecord, speaker: SpeakerRecord | null) {
  return {
    ...(talk.format ? { format: talk.format } : {}),
    publishedAt: toIsoDate(talk.publishedAt),
    scripture: talk.scripture,
    slug: talk.slug,
    speaker: speaker ? toSpeakerResult(speaker) : null,
    title: talk.title,
    topics: talk.topicSlugs,
    url: speaker
      ? buildAbsoluteUrl(buildTalkPath({ slug: talk.slug, speaker }))
      : undefined,
  };
}

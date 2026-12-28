import type { SpeakerListItem } from '@/features/speakers/types';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { Talk, TalkWithTopicIds } from '@/features/talks/types';

import { formatUtcDate } from '@/convex/lib/publishedAt';
import { slugify } from '@/convex/lib/utils';
import { buildStudyGuidePath, buildTalkPath } from '@/features/talks/utils';

export interface TalkUrlChange {
  newUrl: string;
  oldUrl: string;
}

export type TalkMainAction = 'publish' | 'save';

export function getTalkMainAction(savedStatus: Talk['status']): TalkMainAction {
  return savedStatus === 'published' ? 'save' : 'publish';
}

const PUBLISH_REQUIRED_FIELDS = [
  ['mediaUrl', 'Media URL'],
  ['title', 'Title'],
  ['speakerId', 'Speaker'],
] as const;

/** Fields a draft may leave empty but publishing needs, in form order. */
export function getMissingPublishFields(values: TalkFormData) {
  return PUBLISH_REQUIRED_FIELDS.filter(([name]) => !values[name]?.trim()).map(
    ([name, label]) => ({ message: `${label} is required to publish`, name })
  );
}

export function getTalkFormValues(talk: TalkWithTopicIds): TalkFormData {
  return {
    collectionId: talk.collectionId,
    collectionOrder: talk.collectionId ? talk.collectionOrder : undefined,
    featured: talk.featured ?? false,
    format: talk.format ?? '',
    mediaUrl: talk.mediaUrl ?? '',
    publishedAt: talk.publishedAt ? formatUtcDate(talk.publishedAt) : '',
    scripture: talk.scripture ?? '',
    slug: talk.slug ?? '',
    speakerId: talk.speakerId,
    title: talk.title ?? '',
    topicIds: talk.topicIds,
  };
}

export function getUrlChangeForTalk(
  talk: Talk,
  data: TalkFormData
): TalkUrlChange | null {
  if (talk.status !== 'published') {
    return null;
  }

  const oldTalkSlug = talk.slug;
  // The server falls back to the title the same way.
  const newTalkSlug = slugify(data.slug ?? '') || slugify(data.title);
  const slugChanged = newTalkSlug !== oldTalkSlug;
  const speakerChanged = data.speakerId !== talk.speakerId;

  if (!(slugChanged || speakerChanged)) {
    return null;
  }

  const speakerSegment = speakerChanged ? '<new-speaker>' : '<speaker>';

  return {
    newUrl: buildTalkPath({
      slug: newTalkSlug,
      speaker: { slug: speakerSegment },
    }),
    oldUrl: buildTalkPath({
      slug: oldTalkSlug,
      speaker: { slug: '<speaker>' },
    }),
  };
}

function findSpeakerSlug(
  talk: Pick<Talk, 'speakerId'>,
  speakers: SpeakerListItem[]
) {
  return speakers.find((speaker) => speaker._id === talk.speakerId)?.slug;
}

/** The live page of a published talk; none for a draft or a speaker without a slug yet. */
export function resolveTalkPublicPath(
  talk: Pick<Talk, 'slug' | 'speakerId' | 'status'>,
  speakers: SpeakerListItem[]
) {
  const speakerSlug = findSpeakerSlug(talk, speakers);

  return talk.status === 'published' && speakerSlug
    ? buildTalkPath({ slug: talk.slug, speaker: { slug: speakerSlug } })
    : undefined;
}

export function resolveStudyGuidePath(
  talk: Pick<Talk, 'slug' | 'speakerId'>,
  speakers: SpeakerListItem[]
) {
  const speakerSlug = findSpeakerSlug(talk, speakers);

  return speakerSlug
    ? buildStudyGuidePath({ slug: talk.slug, speaker: { slug: speakerSlug } })
    : undefined;
}

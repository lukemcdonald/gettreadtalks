import type { Speaker } from '@/features/speakers/types';

import { getSpeakerAvatarUrl } from '@/features/speakers/get-speaker-avatar-url';
import { buildSpeakerPath, getSpeakerName } from '@/features/speakers/utils';
import { buildAbsoluteUrl } from '@/lib/entities/paths';

export function buildSpeakerCreatorJsonLd(
  speaker: Pick<Speaker, 'firstName' | 'lastName' | 'slug'>
) {
  const imageUrl = getSpeakerAvatarUrl(speaker);

  return {
    '@type': 'Person' as const,
    ...(imageUrl && { image: buildAbsoluteUrl(imageUrl) }),
    name: getSpeakerName(speaker),
    url: buildAbsoluteUrl(buildSpeakerPath(speaker)),
  };
}

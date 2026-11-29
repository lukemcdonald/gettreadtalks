'use client';

import type { Speaker } from '@/features/speakers/types';

import { ShareButton } from '@/components/share-button';
import { getSpeakerName } from '@/features/speakers/utils';
import { buildSpeakerTrackProps, track } from '@/services/analytics';

interface ShareSpeakerButtonProps {
  speaker: Pick<Speaker, '_id' | 'firstName' | 'lastName' | 'slug'>;
}

export function ShareSpeakerButton({ speaker }: ShareSpeakerButtonProps) {
  return (
    <ShareButton
      appearance="label"
      onShare={(method) =>
        track('speaker_shared', {
          method,
          ...buildSpeakerTrackProps(speaker),
        })
      }
      title={getSpeakerName(speaker)}
    />
  );
}

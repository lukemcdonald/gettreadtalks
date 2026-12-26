'use client';

import type { Clip } from '@/features/clips/types';

import { ShareButton } from '@/components/share-button';
import { buildClipTrackProps, track } from '@/services/analytics';

interface ShareClipButtonProps {
  clip: Pick<Clip, '_id' | 'slug' | 'title'>;
}

export function ShareClipButton({ clip }: ShareClipButtonProps) {
  return (
    <ShareButton
      appearance="label"
      onShare={(method) =>
        track('clip_shared', {
          ...buildClipTrackProps(clip),
          method,
        })
      }
      title={clip.title}
    />
  );
}

'use client';

import type { Speaker } from '@/features/speakers/types';
import type { Talk } from '@/features/talks/types';

import { getActionErrorMessage } from '@/components/actions-group/action-result';
import { toastManager } from '@/components/ui';
import { updateTalkFeaturedAction } from '@/features/talks/actions/update-talk-featured';
import { useOptimisticToggle } from '@/hooks/use-optimistic-toggle';
import { buildTalkTrackProps, track } from '@/services/analytics';
import { reportUnexpectedError } from '@/services/errors';

function showFeaturedError(title: string) {
  toastManager.add({ title, type: 'error' });
}

export function useToggleTalkFeatured({
  speaker,
  talk,
}: {
  speaker?: Pick<Speaker, '_id' | 'slug'> | null;
  talk: Pick<Talk, '_id' | 'featured' | 'slug'>;
}) {
  const talkId = talk._id;

  async function setFeatured(next: boolean) {
    try {
      const result = await updateTalkFeaturedAction(talkId, next);

      if (!result.success) {
        clearOptimistic();
        showFeaturedError(getActionErrorMessage(result));
        return;
      }

      track(
        next ? 'talk_featured' : 'talk_unfeatured',
        buildTalkTrackProps(talk, speaker)
      );
    } catch (error) {
      clearOptimistic();
      showFeaturedError(
        reportUnexpectedError(error, {
          fingerprint: ['convex', 'updateTalkFeatured'],
        })
      );
    }
  }

  const { clearOptimistic, isActive, toggle } = useOptimisticToggle({
    data: talk.featured ?? false,
    onToggle: (next) => {
      void setFeatured(next);
    },
  });

  return { isFeatured: isActive, toggle };
}

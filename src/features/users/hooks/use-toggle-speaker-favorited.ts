'use client';

import type { Speaker } from '@/features/speakers/types';

import { useQuery } from 'convex/react';

import { api } from '@/convex/_generated/api';
import { revalidateUserLists } from '@/features/users/actions/revalidate-user-lists';
import { useMutation } from '@/hooks/use-mutation';
import { useOptimisticToggle } from '@/hooks/use-optimistic-toggle';
import { buildSpeakerTrackProps, track } from '@/services/analytics';

export function useToggleSpeakerFavorited({
  speaker,
}: {
  speaker: Pick<Speaker, '_id' | 'slug'>;
}) {
  const speakerId = speaker._id;
  const data = useQuery(api.users.isSpeakerFavorited, { speakerId });

  const { clearOptimistic, isActive, isLoading, toggle } = useOptimisticToggle({
    data,
    onToggle: (next) => {
      if (next) {
        favorite.mutate({ speakerId });
      } else {
        unfavorite.mutate({ speakerId });
      }
    },
  });

  const favorite = useMutation(api.users.favoriteSpeaker, {
    onError: clearOptimistic,
    onSuccess: () => {
      void revalidateUserLists();
      track('speaker_favorited', buildSpeakerTrackProps(speaker));
    },
  });

  const unfavorite = useMutation(api.users.unfavoriteSpeaker, {
    onError: clearOptimistic,
    onSuccess: () => {
      void revalidateUserLists();
      track('speaker_unfavorited', buildSpeakerTrackProps(speaker));
    },
  });

  return { isFavorited: isActive, isLoading, toggle };
}

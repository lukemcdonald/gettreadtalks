'use client';

import type { Clip } from '@/features/clips/types';

import { useQuery } from 'convex/react';

import { api } from '@/convex/_generated/api';
import { revalidateUserLists } from '@/features/users/actions/revalidate-user-lists';
import { useMutation } from '@/hooks/use-mutation';
import { useOptimisticToggle } from '@/hooks/use-optimistic-toggle';
import { buildClipTrackProps, track } from '@/services/analytics';

export function useToggleClipFavorited({
  clip,
}: {
  clip: Pick<Clip, '_id' | 'slug'>;
}) {
  const clipId = clip._id;
  const data = useQuery(api.users.isClipFavorited, { clipId });

  const { clearOptimistic, isActive, isLoading, toggle } = useOptimisticToggle({
    data,
    onToggle: (next) => {
      if (next) {
        favorite.mutate({ clipId });
      } else {
        unfavorite.mutate({ clipId });
      }
    },
  });

  const favorite = useMutation(api.users.favoriteClip, {
    onError: clearOptimistic,
    onSuccess: () => {
      void revalidateUserLists();
      track('clip_favorited', buildClipTrackProps(clip));
    },
  });

  const unfavorite = useMutation(api.users.unfavoriteClip, {
    onError: clearOptimistic,
    onSuccess: () => {
      void revalidateUserLists();
      track('clip_unfavorited', buildClipTrackProps(clip));
    },
  });

  return { isFavorited: isActive, isLoading, toggle };
}

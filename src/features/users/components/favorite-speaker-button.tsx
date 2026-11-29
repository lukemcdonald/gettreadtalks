'use client';

import type { Speaker } from '@/features/speakers/types';

import { Authenticated } from 'convex/react';
import { HeartIcon } from 'lucide-react';

import { ActionButton } from '@/components/ui';
import { useToggleSpeakerFavorited } from '@/features/users/hooks/use-toggle-speaker-favorited';

interface FavoriteSpeakerButtonProps {
  speaker: Pick<Speaker, '_id' | 'slug'>;
}

function FavoriteButton({ speaker }: FavoriteSpeakerButtonProps) {
  const { isFavorited, isLoading, toggle } = useToggleSpeakerFavorited({
    speaker,
  });

  return (
    <ActionButton
      data-testid="favorite-speaker"
      icon={HeartIcon}
      label="Favorite"
      loading={isLoading}
      onClick={toggle}
      pressed={isFavorited}
    />
  );
}

export function FavoriteSpeakerButton({ speaker }: FavoriteSpeakerButtonProps) {
  return (
    <Authenticated>
      <FavoriteButton speaker={speaker} />
    </Authenticated>
  );
}

'use client';

import type { Clip } from '@/features/clips/types';

import { Authenticated } from 'convex/react';

import { useToggleClipFavorited } from '@/features/users/hooks/use-toggle-clip-favorited';

import { FavoriteButtonView } from './favorite-button-view';

interface FavoriteClipButtonProps {
  clip: Pick<Clip, '_id' | 'slug'>;
}

function FavoriteClipButtonLive({ clip }: FavoriteClipButtonProps) {
  const { isFavorited, isLoading, toggle } = useToggleClipFavorited({
    clip,
  });

  return (
    <FavoriteButtonView
      entity="clip"
      isFavorited={isFavorited}
      isLoading={isLoading}
      onToggle={toggle}
    />
  );
}

export function FavoriteClipButton({ clip }: FavoriteClipButtonProps) {
  return (
    <Authenticated>
      <FavoriteClipButtonLive clip={clip} />
    </Authenticated>
  );
}

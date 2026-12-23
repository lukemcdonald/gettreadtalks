'use client';

import type { Speaker } from '@/features/speakers/types';

import { Authenticated } from 'convex/react';

import { useToggleSpeakerFavorited } from '@/features/users/hooks/use-toggle-speaker-favorited';

import { FavoriteSpeakerButtonView } from './favorite-speaker-button-view';

interface FavoriteSpeakerButtonProps {
  speaker: Pick<Speaker, '_id' | 'slug'>;
}

function FavoriteSpeakerButtonLive({ speaker }: FavoriteSpeakerButtonProps) {
  const { isFavorited, isLoading, toggle } = useToggleSpeakerFavorited({
    speaker,
  });

  return (
    <FavoriteSpeakerButtonView
      isFavorited={isFavorited}
      isLoading={isLoading}
      onToggle={toggle}
    />
  );
}

export function FavoriteSpeakerButton({ speaker }: FavoriteSpeakerButtonProps) {
  return (
    <Authenticated>
      <FavoriteSpeakerButtonLive speaker={speaker} />
    </Authenticated>
  );
}

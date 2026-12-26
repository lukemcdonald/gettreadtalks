'use client';

import type { Speaker } from '@/features/speakers/types';
import type { Talk } from '@/features/talks/types';

import { Authenticated } from 'convex/react';

import { useToggleTalkFavorited } from '@/features/users/hooks/use-toggle-talk-favorited';

import { FavoriteButtonView } from './favorite-button-view';

interface FavoriteTalkButtonProps {
  speaker?: Pick<Speaker, '_id' | 'slug'> | null;
  talk: Pick<Talk, '_id' | 'slug'>;
}

function FavoriteTalkButtonLive({ speaker, talk }: FavoriteTalkButtonProps) {
  const { isFavorited, isLoading, toggle } = useToggleTalkFavorited({
    speaker,
    talk,
  });

  return (
    <FavoriteButtonView
      entity="talk"
      isFavorited={isFavorited}
      isLoading={isLoading}
      onToggle={toggle}
    />
  );
}

export function FavoriteTalkButton({ speaker, talk }: FavoriteTalkButtonProps) {
  return (
    <Authenticated>
      <FavoriteTalkButtonLive speaker={speaker} talk={talk} />
    </Authenticated>
  );
}

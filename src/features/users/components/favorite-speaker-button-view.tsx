'use client';

import { HeartIcon } from 'lucide-react';

import { ActionButton } from '@/components/ui';

interface FavoriteSpeakerButtonViewProps {
  isFavorited: boolean;
  isLoading: boolean;
  onToggle: () => void;
}

export function FavoriteSpeakerButtonView({
  isFavorited,
  isLoading,
  onToggle,
}: FavoriteSpeakerButtonViewProps) {
  return (
    <ActionButton
      data-testid="favorite-speaker"
      icon={HeartIcon}
      label="Favorite"
      loading={isLoading}
      onClick={onToggle}
      pressed={isFavorited}
    />
  );
}

'use client';

import { HeartIcon } from 'lucide-react';

import { ActionButton } from '@/components/ui';

interface FavoriteTalkButtonViewProps {
  isFavorited: boolean;
  isLoading: boolean;
  onToggle: () => void;
}

export function FavoriteTalkButtonView({
  isFavorited,
  isLoading,
  onToggle,
}: FavoriteTalkButtonViewProps) {
  return (
    <ActionButton
      data-testid="favorite-talk"
      icon={HeartIcon}
      label="Favorite"
      loading={isLoading}
      onClick={onToggle}
      pressed={isFavorited}
    />
  );
}

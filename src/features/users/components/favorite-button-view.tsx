'use client';

import { HeartIcon } from 'lucide-react';

import { ActionButton } from '@/components/ui';

interface FavoriteButtonViewProps {
  entity: 'clip' | 'speaker' | 'talk';
  isFavorited: boolean;
  isLoading: boolean;
  onToggle: () => void;
}

export function FavoriteButtonView({
  entity,
  isFavorited,
  isLoading,
  onToggle,
}: FavoriteButtonViewProps) {
  return (
    <ActionButton
      data-testid={`favorite-${entity}`}
      icon={HeartIcon}
      label="Favorite"
      loading={isLoading}
      onClick={onToggle}
      pressed={isFavorited}
    />
  );
}

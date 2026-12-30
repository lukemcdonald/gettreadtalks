'use client';

import type { Speaker } from '@/features/speakers/types';
import type { Talk } from '@/features/talks/types';

import { StarIcon } from 'lucide-react';

import { ActionButton } from '@/components/ui';
import { updateTalkFeaturedAction } from '@/features/talks/actions/update-talk-featured';
import { useToggleTalkFeatured } from '@/features/talks/hooks/use-toggle-talk-featured';
import { useIsAdmin } from '@/features/users/hooks/use-is-admin';

interface FeatureTalkButtonProps {
  speaker?: Pick<Speaker, '_id' | 'slug'> | null;
  talk: Pick<Talk, '_id' | 'featured' | 'slug'>;
}

export function FeatureTalkButton({ speaker, talk }: FeatureTalkButtonProps) {
  const isAdmin = useIsAdmin();
  const { isFeatured, toggle } = useToggleTalkFeatured({
    speaker,
    talk,
    updateFeatured: updateTalkFeaturedAction,
  });

  if (!isAdmin) {
    return null;
  }

  return (
    <ActionButton
      icon={StarIcon}
      label="Feature"
      onClick={toggle}
      pressed={isFeatured}
    />
  );
}

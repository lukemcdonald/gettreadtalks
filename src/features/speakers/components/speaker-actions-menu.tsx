'use client';

import type { ComponentProps } from 'react';

import { deleteSpeakerAction } from '@/features/speakers/actions/delete-speaker';
import { SpeakerActionsMenuView } from '@/features/speakers/components/speaker-actions-menu-view';

export function SpeakerActionsMenu(
  props: Omit<ComponentProps<typeof SpeakerActionsMenuView>, 'onDeleteAction'>
) {
  return (
    <SpeakerActionsMenuView onDeleteAction={deleteSpeakerAction} {...props} />
  );
}

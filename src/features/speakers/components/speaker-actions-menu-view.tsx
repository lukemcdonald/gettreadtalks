'use client';

import type { Speaker, SpeakerId } from '@/features/speakers/types';

import { EntityActionsMenu } from '@/components/actions-group';
import { pluralize } from '@/utils';

interface SpeakerActionsMenuViewProps {
  clipCount: number;
  onDeleteAction: (speakerId: SpeakerId) => Promise<unknown>;
  speaker: Pick<Speaker, '_id' | 'firstName' | 'lastName'>;
  talkCount: number;
  viewUrl?: string;
}

export function SpeakerActionsMenuView({
  clipCount,
  onDeleteAction,
  speaker,
  talkCount,
  viewUrl,
}: SpeakerActionsMenuViewProps) {
  const parts: string[] = [];
  if (talkCount > 0) {
    parts.push(`${talkCount} ${pluralize(talkCount, 'talk', 'talks')}`);
  }
  if (clipCount > 0) {
    parts.push(`${clipCount} ${pluralize(clipCount, 'clip', 'clips')}`);
  }

  return (
    <EntityActionsMenu
      blockReason={
        parts.length > 0
          ? `This speaker has ${parts.join(' and ')} associated. Remove all associated content before deleting.`
          : undefined
      }
      entity="speaker"
      id={speaker._id as SpeakerId}
      name={`${speaker.firstName} ${speaker.lastName}`}
      onDeleteAction={onDeleteAction}
      viewUrl={viewUrl}
    />
  );
}

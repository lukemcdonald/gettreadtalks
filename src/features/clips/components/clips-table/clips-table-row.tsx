import type { AdminClip } from '@/features/clips/types';

import { ManageRow } from '@/components/manage-table';
import { ClipActionsMenu } from '@/features/clips/components/clip-actions-menu';
import { buildClipPath } from '@/features/clips/utils';
import { getSpeakerName } from '@/features/speakers/utils';
import { buildEntityEditPath } from '@/lib/entities/paths';

interface ClipsTableRowProps {
  clip: AdminClip;
}

export function ClipsTableRow({ clip }: ClipsTableRowProps) {
  const editPath = buildEntityEditPath('clips', clip._id);
  // A clip stays off the site until its talk is published.
  const isPublic =
    clip.status === 'published' &&
    (!clip.talkId || clip.talkStatus === 'published');
  const talkLabel =
    clip.talkStatus === 'draft'
      ? `${clip.talkTitle || 'Untitled talk'} (draft)`
      : clip.talkTitle;

  return (
    <ManageRow
      actions={
        <ClipActionsMenu
          clip={clip}
          clipUrl={isPublic ? buildClipPath(clip) : undefined}
        />
      }
      editHref={editPath}
      status={clip.status}
      subtitle={talkLabel || getSpeakerName(clip.speaker) || undefined}
      title={clip.title || 'Untitled clip'}
    />
  );
}

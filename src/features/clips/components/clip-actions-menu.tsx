'use client';

import type { AdminClip } from '@/features/clips/types';

import { ContentActionsGroup } from '@/components/actions-group';
import { destroyClipAction } from '@/features/clips/actions/destroy-clip';
import { publishClipAction } from '@/features/clips/actions/publish-clip';
import { unpublishClipAction } from '@/features/clips/actions/unpublish-clip';
import { buildAdminListPath, buildEntityEditPath } from '@/lib/entities/paths';

interface ClipActionsMenuProps {
  clip: AdminClip;
  clipUrl?: string;
}

export function ClipActionsMenu({ clip, clipUrl }: ClipActionsMenuProps) {
  const clipId = clip._id;

  return (
    <ContentActionsGroup
      content={clip}
      contentType="clip"
      editUrl={buildEntityEditPath('clips', clipId)}
      listUrl={buildAdminListPath('clips')}
      onDeleteAction={() => destroyClipAction(clipId)}
      onPublishAction={() => publishClipAction(clipId)}
      onUnpublishAction={() => unpublishClipAction(clipId)}
      viewUrl={clipUrl}
    />
  );
}

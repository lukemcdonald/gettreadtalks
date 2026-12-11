'use client';

import type { AdminClip } from '@/features/clips/types';

import { useRouter } from 'next/navigation';

import { ContentActionsGroup } from '@/components/actions-group';
import { publishClipAction } from '@/features/clips/actions/publish-clip';
import { unpublishClipAction } from '@/features/clips/actions/unpublish-clip';
import { useDestroyClip } from '@/features/clips/hooks/use-destroy-clip';
import { buildAdminListPath, buildEntityEditPath } from '@/lib/entities/paths';

interface ClipActionsMenuProps {
  clip: AdminClip;
  clipUrl?: string;
}

export function ClipActionsMenu({ clip, clipUrl }: ClipActionsMenuProps) {
  const clipId = clip._id;
  const router = useRouter();

  const { destroyClip } = useDestroyClip({
    onSuccess: () => {
      router.push(buildAdminListPath('clips'));
    },
  });

  async function handleDelete() {
    return await destroyClip(clipId);
  }

  return (
    <ContentActionsGroup
      content={clip}
      contentType="clip"
      editUrl={buildEntityEditPath('clips', clipId)}
      listUrl={buildAdminListPath('clips')}
      onDeleteAction={handleDelete}
      onPublishAction={() => publishClipAction(clipId)}
      onUnpublishAction={() => unpublishClipAction(clipId)}
      viewUrl={clipUrl}
    />
  );
}

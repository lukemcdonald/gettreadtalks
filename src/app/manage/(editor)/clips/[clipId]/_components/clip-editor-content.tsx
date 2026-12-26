import type { ClipId } from '@/features/clips/types';

import { redirect } from 'next/navigation';

import {
  loadSpeakerOptions,
  loadTalkOptions,
} from '@/app/manage/(editor)/_queries/load-form-options';
import { destroyClipAction } from '@/features/clips/actions/destroy-clip';
import { publishClipAction } from '@/features/clips/actions/publish-clip';
import { unpublishClipAction } from '@/features/clips/actions/unpublish-clip';
import { updateClipAction } from '@/features/clips/actions/update-clip';
import { EditClipForm } from '@/features/clips/components/edit-clip-form';
import { loadClip } from '@/features/clips/queries/load-clip';
import { ADMIN_LIST_PATHS } from '@/lib/entities/paths';

export async function ClipEditorContent({
  params,
}: {
  params: Promise<{ clipId: ClipId }>;
}) {
  const { clipId } = await params;
  const [clip, speakers, talks] = await Promise.all([
    loadClip(clipId),
    loadSpeakerOptions(),
    loadTalkOptions(),
  ]);

  if (!clip) {
    redirect(ADMIN_LIST_PATHS.clips);
  }

  return (
    <EditClipForm
      clip={clip}
      destroyClipAction={destroyClipAction}
      publishClipAction={publishClipAction}
      speakers={speakers}
      talks={talks}
      unpublishClipAction={unpublishClipAction}
      updateClipAction={updateClipAction}
    />
  );
}

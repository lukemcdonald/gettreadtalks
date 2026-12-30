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
import { loadClipBySlug } from '@/features/clips/queries/load-clip-by-slug';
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

  // Untitled drafts share an empty slug, so only a published clip is looked up.
  const isPublic =
    clip.status === 'published' && (await loadClipBySlug(clip.slug)) !== null;

  return (
    <EditClipForm
      clip={clip}
      destroyClipAction={destroyClipAction}
      isPublic={isPublic}
      publishClipAction={publishClipAction}
      speakers={speakers}
      talks={talks}
      unpublishClipAction={unpublishClipAction}
      updateClipAction={updateClipAction}
    />
  );
}

import type { ClipId } from '@/features/clips/types';

import { redirect } from 'next/navigation';

import { loadFormOptions } from '@/app/manage/(editor)/_queries/load-form-options';
import { EditClipForm } from '@/features/clips/components/edit-clip-form';
import { loadClip } from '@/features/clips/queries/load-clip';
import { ADMIN_LIST_PATHS } from '@/lib/entities/paths';
import { parseStatusPrefill } from '@/lib/entities/status-prefill';

export async function ClipEditorContent({
  params,
  searchParams,
}: {
  params: Promise<{ clipId: ClipId }>;
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const [{ clipId }, { status }] = await Promise.all([params, searchParams]);
  const [clip, { speakers, talks }] = await Promise.all([
    loadClip(clipId),
    loadFormOptions(),
  ]);

  if (!clip) {
    redirect(ADMIN_LIST_PATHS.clips);
  }

  return (
    <EditClipForm
      clip={clip}
      speakers={speakers}
      statusPrefill={parseStatusPrefill(status)}
      talks={talks}
    />
  );
}

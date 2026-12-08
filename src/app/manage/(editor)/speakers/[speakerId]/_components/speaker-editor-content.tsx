import type { SpeakerId } from '@/features/speakers/types';

import { redirect } from 'next/navigation';

import { EditSpeakerForm } from '@/features/speakers/components/edit-speaker-form';
import { loadSpeaker } from '@/features/speakers/queries/load-speaker';
import { loadSpeakerBySlug } from '@/features/speakers/queries/load-speaker-by-slug';
import { ADMIN_LIST_PATHS } from '@/lib/entities/paths';

export async function SpeakerEditorContent({
  params,
}: {
  params: Promise<{ speakerId: SpeakerId }>;
}) {
  const { speakerId } = await params;
  const speaker = await loadSpeaker(speakerId);

  if (!speaker) {
    redirect(ADMIN_LIST_PATHS.speakers);
  }

  // Same rule as the Manage list: published once a talk or clip is public.
  const publicSpeaker = await loadSpeakerBySlug(speaker.slug);
  const isPublished = Boolean(
    publicSpeaker?.talks.length || publicSpeaker?.clips.length
  );

  return (
    <EditSpeakerForm
      speaker={speaker}
      status={isPublished ? 'published' : 'draft'}
    />
  );
}

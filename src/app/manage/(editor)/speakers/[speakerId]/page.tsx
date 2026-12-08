import type { SpeakerId } from '@/features/speakers/types';

import { Suspense } from 'react';

import { SpeakerEditorContent } from '@/app/manage/(editor)/speakers/[speakerId]/_components/speaker-editor-content';
import { Skeleton } from '@/components/ui';

export default function SpeakerEditorPage({
  params,
}: {
  params: Promise<{ speakerId: SpeakerId }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <SpeakerEditorContent params={params} />
    </Suspense>
  );
}

import type { TalkId } from '@/features/talks/types';
import type { Metadata } from 'next';

import { Suspense } from 'react';

import { TalkEditorLoader } from '@/app/manage/(editor)/talks/[talkId]/_components/talk-editor-loader';
import { Skeleton } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Edit Talk',
};

interface TalkEditorPageProps {
  params: Promise<{ talkId: TalkId }>;
}

export default function TalkEditorPage({ params }: TalkEditorPageProps) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <TalkEditorLoader params={params} />
    </Suspense>
  );
}

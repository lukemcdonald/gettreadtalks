import type { TopicId } from '@/features/topics/types';

import { Suspense } from 'react';

import { TopicEditorContent } from '@/app/manage/(editor)/topics/[topicId]/_components/topic-editor-content';
import { Skeleton } from '@/components/ui';

export default function TopicEditorPage({
  params,
}: {
  params: Promise<{ topicId: TopicId }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <TopicEditorContent params={params} />
    </Suspense>
  );
}

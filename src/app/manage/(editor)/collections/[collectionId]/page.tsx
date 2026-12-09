import type { CollectionId } from '@/features/collections/types';

import { Suspense } from 'react';

import { CollectionEditorContent } from '@/app/manage/(editor)/collections/[collectionId]/_components/collection-editor-content';
import { Skeleton } from '@/components/ui';

export default function CollectionEditorPage({
  params,
}: {
  params: Promise<{ collectionId: CollectionId }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <CollectionEditorContent params={params} />
    </Suspense>
  );
}

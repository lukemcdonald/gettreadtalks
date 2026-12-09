import type { ClipId } from '@/features/clips/types';

import { Suspense } from 'react';

import { ClipEditorContent } from '@/app/manage/(editor)/clips/[clipId]/_components/clip-editor-content';
import { Skeleton } from '@/components/ui';

export default function ClipEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ clipId: ClipId }>;
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ClipEditorContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

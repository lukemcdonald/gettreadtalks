import { Suspense } from 'react';

import { CreateClipEditorContent } from '@/app/manage/(editor)/clips/new/_components/create-clip-editor-content';
import { Skeleton } from '@/components/ui';

export default function NewClipPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <CreateClipEditorContent />
    </Suspense>
  );
}

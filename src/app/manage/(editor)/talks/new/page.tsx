import type { Metadata } from 'next';

import { Suspense } from 'react';

import { CreateTalkFormLoader } from '@/app/manage/(editor)/talks/new/_components/create-talk-form-loader';
import { Skeleton } from '@/components/ui';

export const metadata: Metadata = {
  title: 'New Talk',
};

export default function NewTalkPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <CreateTalkFormLoader />
    </Suspense>
  );
}

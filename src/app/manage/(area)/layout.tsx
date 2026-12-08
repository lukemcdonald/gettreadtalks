import type { ReactNode } from 'react';

import { Suspense } from 'react';

import { ListReturnPathRecorder } from '@/components/editor-shell';
import { AreaLayout } from '@/components/layouts';

export default function ManageAreaLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <AreaLayout>
      <Suspense fallback={null}>
        <ListReturnPathRecorder />
      </Suspense>
      {children}
    </AreaLayout>
  );
}

import type { ReactNode } from 'react';

import { Suspense } from 'react';

import { ListReturnPathRecorder } from '@/components/editor-shell';

/** List pages record their query so the editor back link returns to it. */
export default function ManageListLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <>
      <Suspense fallback={null}>
        <ListReturnPathRecorder />
      </Suspense>
      {children}
    </>
  );
}

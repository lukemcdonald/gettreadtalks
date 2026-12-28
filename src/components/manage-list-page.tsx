import type { AdminEntity } from '@/lib/entities/paths';
import type { ComponentProps, ReactNode } from 'react';

import { Suspense } from 'react';

import { ManageNewButton } from '@/components/manage-new-button';
import { ManagePageHeader } from '@/components/manage-page-header';
import { ManageFilters, ManageTableSkeleton } from '@/components/manage-table';
import { Skeleton } from '@/components/ui';

type ManageListPageProps = ComponentProps<typeof ManageFilters> & {
  children: ReactNode;
  entity: AdminEntity;
  title: string;
};

export function ManageListPage({
  children,
  entity,
  title,
  ...delegated
}: ManageListPageProps) {
  return (
    <>
      <ManagePageHeader
        action={<ManageNewButton entity={entity} />}
        title={title}
      />
      <Suspense fallback={<Skeleton className="h-16 w-full" />}>
        <ManageFilters {...delegated} />
      </Suspense>
      <Suspense fallback={<ManageTableSkeleton resource={entity} />}>
        {children}
      </Suspense>
    </>
  );
}

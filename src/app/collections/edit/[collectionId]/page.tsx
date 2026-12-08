import type { ManageListSearchParams } from '@/components/manage-table';
import type { CollectionId } from '@/features/collections/types';

import { EditCollectionSheetPage } from '@/app/@sheet/_components/edit-collection-sheet-page';
import { AdminSheetFallback } from '@/app/_components/admin-sheet-fallback';
import ManageCollectionsPage from '@/app/manage/(area)/collections/page';
import { ADMIN_LIST_PATHS, buildEntityEditPath } from '@/lib/entities/paths';

interface PageProps {
  params: Promise<{ collectionId: CollectionId }>;
  searchParams: Promise<ManageListSearchParams>;
}

export default async function Page({ params, searchParams }: PageProps) {
  const { collectionId } = await params;

  return (
    <AdminSheetFallback
      returnPath={buildEntityEditPath('collections', collectionId)}
      sheet={
        <EditCollectionSheetPage
          closeHref={ADMIN_LIST_PATHS.collections}
          params={params}
        />
      }
    >
      <ManageCollectionsPage searchParams={searchParams} />
    </AdminSheetFallback>
  );
}

import type { ManageListSearchParams } from '@/components/manage-table';

import { ManageCollectionsContent } from '@/app/manage/(area)/collections/_components/collections-content';
import { ManageListPage } from '@/components/manage-list-page';
import { PUBLISH_STATUS_OPTIONS } from '@/lib/entities/manage-status';

interface ManageCollectionsPageProps {
  searchParams: Promise<ManageListSearchParams>;
}

export default function ManageCollectionsPage({
  searchParams,
}: ManageCollectionsPageProps) {
  return (
    <ManageListPage
      entity="collections"
      searchPlaceholder="Search collections..."
      statusOptions={PUBLISH_STATUS_OPTIONS}
      title="Collections"
    >
      <ManageCollectionsContent searchParams={searchParams} />
    </ManageListPage>
  );
}

import type { ManageListSearchParams } from '@/components/manage-table';

import { ManageClipsContent } from '@/app/manage/(area)/clips/_components/clips-content';
import { ManageListPage } from '@/components/manage-list-page';
import { PUBLISH_STATUS_OPTIONS } from '@/lib/entities/manage-status';

interface ManageClipsPageProps {
  searchParams: Promise<ManageListSearchParams>;
}

export default function ManageClipsPage({
  searchParams,
}: ManageClipsPageProps) {
  return (
    <ManageListPage
      entity="clips"
      searchPlaceholder="Search clips..."
      statusOptions={PUBLISH_STATUS_OPTIONS}
      title="Clips"
    >
      <ManageClipsContent searchParams={searchParams} />
    </ManageListPage>
  );
}

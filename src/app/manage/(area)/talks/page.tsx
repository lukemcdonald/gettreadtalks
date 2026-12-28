import type { ManageListSearchParams } from '@/components/manage-table';

import { ManageTalksContent } from '@/app/manage/(area)/talks/_components/talks-content';
import { ManageListPage } from '@/components/manage-list-page';
import { PUBLISH_STATUS_OPTIONS } from '@/lib/entities/manage-status';

interface ManageTalksPageProps {
  searchParams: Promise<ManageListSearchParams>;
}

export default function ManageTalksPage({
  searchParams,
}: ManageTalksPageProps) {
  return (
    <ManageListPage
      entity="talks"
      searchPlaceholder="Search talks and speakers..."
      statusOptions={PUBLISH_STATUS_OPTIONS}
      title="Talks"
    >
      <ManageTalksContent searchParams={searchParams} />
    </ManageListPage>
  );
}

import type { ManageListSearchParams } from '@/components/manage-table';

import { ManageSpeakersContent } from '@/app/manage/(area)/speakers/_components/speakers-content';
import { ManageListPage } from '@/components/manage-list-page';
import { PUBLISH_STATUS_OPTIONS } from '@/lib/entities/manage-status';

interface ManageSpeakersPageProps {
  searchParams: Promise<ManageListSearchParams>;
}

export default function ManageSpeakersPage({
  searchParams,
}: ManageSpeakersPageProps) {
  return (
    <ManageListPage
      entity="speakers"
      searchPlaceholder="Search speakers..."
      statusOptions={PUBLISH_STATUS_OPTIONS}
      title="Speakers"
    >
      <ManageSpeakersContent searchParams={searchParams} />
    </ManageListPage>
  );
}

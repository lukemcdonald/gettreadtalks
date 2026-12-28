import type { ManageListSearchParams } from '@/components/manage-table';

import { ManageTopicsContent } from '@/app/manage/(area)/topics/_components/topics-content';
import { ManageListPage } from '@/components/manage-list-page';

interface ManageTopicsPageProps {
  searchParams: Promise<ManageListSearchParams>;
}

export default function ManageTopicsPage({
  searchParams,
}: ManageTopicsPageProps) {
  return (
    <ManageListPage
      entity="topics"
      searchPlaceholder="Search topics..."
      title="Topics"
    >
      <ManageTopicsContent searchParams={searchParams} />
    </ManageListPage>
  );
}

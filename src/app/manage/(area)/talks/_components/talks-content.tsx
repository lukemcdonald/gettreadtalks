import type { StatusType } from '@/lib/entities/types';

import { ManageTable } from '@/components/manage-table';
import { TalksTableRow } from '@/features/talks/components/talks-table/talks-table-row';
import { loadAllTalks } from '@/features/talks/queries/load-all-talks';
import {
  hasManageListFilters,
  parsePublishStatus,
} from '@/lib/entities/manage-status';

export interface ManageTalksSearchParams {
  cursor?: string;
  search?: string;
  status?: StatusType | 'all';
}

interface ManageTalksContentProps {
  searchParams: Promise<ManageTalksSearchParams>;
}

export async function ManageTalksContent({
  searchParams,
}: ManageTalksContentProps) {
  const { cursor, search, status: statusParam } = await searchParams;
  const status = parsePublishStatus(statusParam);
  const result = await loadAllTalks({
    cursor,
    limit: 50,
    search,
    status,
  });

  return (
    <ManageTable
      continueCursor={result.continueCursor}
      cursor={cursor}
      isDone={result.isDone}
      isEmpty={result.talks.length === 0}
      isFiltered={hasManageListFilters({ search, status })}
      itemCount={result.talks.length}
      resource="talks"
    >
      {result.talks.map((talk) => (
        <TalksTableRow key={talk._id} talk={talk} />
      ))}
    </ManageTable>
  );
}

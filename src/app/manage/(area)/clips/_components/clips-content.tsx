import type { ManageListSearchParams } from '@/components/manage-table';

import { ManageTable } from '@/components/manage-table';
import { ClipsTableRow } from '@/features/clips/components/clips-table/clips-table-row';
import { loadAllClips } from '@/features/clips/queries/load-all-clips';
import {
  hasManageListFilters,
  parsePublishStatus,
} from '@/lib/entities/manage-status';

interface ManageClipsContentProps {
  searchParams: Promise<ManageListSearchParams>;
}

export async function ManageClipsContent({
  searchParams,
}: ManageClipsContentProps) {
  const { cursor, search, status: statusParam } = await searchParams;
  const status = parsePublishStatus(statusParam);
  const result = await loadAllClips({
    cursor,
    search,
    status,
  });

  return (
    <ManageTable
      continueCursor={result.continueCursor}
      cursor={cursor}
      isDone={result.isDone}
      isEmpty={result.clips.length === 0}
      isFiltered={hasManageListFilters({ search, status })}
      resource="clips"
    >
      {result.clips.map((clip) => (
        <ClipsTableRow clip={clip} key={clip._id} />
      ))}
    </ManageTable>
  );
}

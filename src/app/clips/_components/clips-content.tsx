import type { ClipWithSpeaker } from '@/features/clips/types';

import { ArchiveBackLink } from '@/components/archive-back-link';
import { ListEmpty } from '@/components/list-empty';
import { Pagination } from '@/components/pagination';
import { ClipsList } from '@/features/clips/components/clips-list';
import { buildClipsPath } from '@/features/clips/utils';

interface ClipsContentProps {
  clips: ClipWithSpeaker[];
  continueCursor: string;
  hasActiveFilters: boolean;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export function ClipsContent({
  clips,
  continueCursor,
  hasActiveFilters,
  hasNextPage,
  hasPrevPage,
}: ClipsContentProps) {
  const pagination = (
    <Pagination
      continueCursor={continueCursor}
      hasNextPage={hasNextPage}
      hasPrevPage={hasPrevPage}
      itemCount={clips.length}
    />
  );

  if (clips.length === 0) {
    return (
      <>
        <ListEmpty
          clearPath={buildClipsPath()}
          description="There are no clips available at this time."
          filteredDescription="No clips match your current filters. Try clearing filters."
          hasActiveFilters={hasActiveFilters}
          title="No clips found"
        />
        {hasNextPage || hasPrevPage ? pagination : null}
      </>
    );
  }

  return (
    <>
      {hasActiveFilters ? (
        <ArchiveBackLink href={buildClipsPath()} label="All clips" />
      ) : null}
      <ClipsList clips={clips} />
      {pagination}
    </>
  );
}

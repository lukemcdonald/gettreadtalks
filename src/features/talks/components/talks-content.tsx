import type { TalkWithSpeaker } from '@/features/talks/types';

import { ListEmpty } from '@/components/list-empty';
import { Pagination } from '@/components/pagination';
import { TalksList } from '@/features/talks/components/talks-list';

interface TalksContentProps {
  clearPath: string;
  continueCursor: string;
  description: string;
  filteredDescription: string;
  hasActiveFilters: boolean;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  talks: TalkWithSpeaker[];
}

export function TalksContent({
  clearPath,
  continueCursor,
  description,
  filteredDescription,
  hasActiveFilters,
  hasNextPage,
  hasPrevPage,
  talks,
}: TalksContentProps) {
  if (talks.length === 0) {
    return (
      <ListEmpty
        clearPath={clearPath}
        description={description}
        filteredDescription={filteredDescription}
        hasActiveFilters={hasActiveFilters}
        title="No talks found"
      />
    );
  }

  return (
    <>
      <TalksList talks={talks} />
      <Pagination
        continueCursor={continueCursor}
        hasNextPage={hasNextPage}
        hasPrevPage={hasPrevPage}
      />
    </>
  );
}

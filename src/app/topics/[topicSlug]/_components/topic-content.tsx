import type { TalkWithSpeaker } from '@/features/talks/types';

import { ListEmpty } from '@/components/list-empty';
import { Pagination } from '@/components/pagination';
import { TalksList } from '@/features/talks/components/talks-list';
import { buildTopicPath } from '@/features/topics/utils';

interface TopicContentProps {
  continueCursor: string;
  hasActiveFilters: boolean;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  talks: TalkWithSpeaker[];
  topicSlug: string;
}

export function TopicContent({
  continueCursor,
  hasActiveFilters,
  hasNextPage,
  hasPrevPage,
  talks,
  topicSlug,
}: TopicContentProps) {
  if (talks.length === 0) {
    return (
      <ListEmpty
        clearPath={buildTopicPath({ slug: topicSlug })}
        description="No talks in this topic yet."
        filteredDescription="No talks in this topic match your search."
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
        itemCount={talks.length}
      />
    </>
  );
}

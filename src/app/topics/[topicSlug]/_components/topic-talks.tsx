import { TalksContent } from '@/features/talks/components/talks-content';
import { loadTopicBySlug } from '@/features/topics/queries/load-topic-by-slug';
import { buildTopicPath } from '@/features/topics/utils';

export interface TopicTalksSearchParams {
  cursor?: string;
  search?: string;
}

interface TopicTalksProps {
  searchParams: Promise<TopicTalksSearchParams>;
  topicSlug: string;
}

export async function TopicTalks({ searchParams, topicSlug }: TopicTalksProps) {
  const { cursor, search } = await searchParams;
  const topicResult = await loadTopicBySlug({
    cursor,
    search,
    slug: topicSlug,
  });

  if (!topicResult) {
    return null;
  }

  const { continueCursor, isDone, talks } = topicResult;

  return (
    <TalksContent
      clearPath={buildTopicPath({ slug: topicSlug })}
      continueCursor={continueCursor}
      description="No talks in this topic yet."
      filteredDescription="No talks in this topic match your search."
      hasActiveFilters={!!search?.trim()}
      hasNextPage={!isDone}
      hasPrevPage={!!cursor}
      talks={talks}
    />
  );
}

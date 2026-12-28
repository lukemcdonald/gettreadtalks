import type { TopicBrowseSectionProps } from './topic-browse-section';

import { ListEmpty } from '@/components/list-empty';
import { buildTopicsPath } from '@/features/topics/utils';

import { TopicBrowseSection } from './topic-browse-section';

export interface TopicsBrowseSearchParams {
  topics?: string;
}

interface TopicsBrowseContentProps {
  searchParams: Promise<TopicsBrowseSearchParams>;
  topics: TopicBrowseSectionProps[];
}

export async function TopicsBrowseContent({
  searchParams,
  topics,
}: TopicsBrowseContentProps) {
  const params = await searchParams;
  const selectedTopics = params.topics?.split(',').filter(Boolean) ?? [];

  const filteredTopics =
    selectedTopics.length > 0
      ? topics.filter((item) => selectedTopics.includes(item.topic.slug))
      : topics;

  if (filteredTopics.length === 0) {
    return (
      <ListEmpty
        clearPath={buildTopicsPath()}
        description="There are no topics available at this time."
        filteredDescription="No topics match your current filters. Try adjusting your selection or clearing filters."
        hasActiveFilters={selectedTopics.length > 0}
        title="No topics found"
      />
    );
  }

  return (
    <div className="space-y-16">
      {filteredTopics.map((item) => (
        <TopicBrowseSection key={item.topic.slug} {...item} />
      ))}
    </div>
  );
}

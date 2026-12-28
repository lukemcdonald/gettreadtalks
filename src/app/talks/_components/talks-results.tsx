import { PUBLIC_LISTING_PAGE_SIZE } from '@/constants/ui';
import { parseTalkFormat } from '@/convex/model/talks/validators';
import { TalksContent } from '@/features/talks/components/talks-content';
import { loadTalks } from '@/features/talks/queries/load-talks';
import { buildTalksPath } from '@/features/talks/utils';
import { parseSlugList } from '@/lib/search-params';

export interface TalksSearchParams {
  cursor?: string;
  featured?: string;
  format?: string;
  search?: string;
  sort?: string;
  speakers?: string;
  topics?: string;
}

interface TalksResultsProps {
  searchParams: Promise<TalksSearchParams>;
}

// fallow-ignore-next-line complexity
export async function TalksResults({ searchParams }: TalksResultsProps) {
  const params = await searchParams;
  const format = parseTalkFormat(params.format);
  const speakerSlugs = parseSlugList(params.speakers);
  const topicSlugs = parseSlugList(params.topics);
  const result = await loadTalks({
    cursor: params.cursor,
    featured: params.featured === 'true',
    format,
    limit: PUBLIC_LISTING_PAGE_SIZE,
    search: params.search,
    sort: params.sort,
    speakerSlugs,
    topicSlugs,
  });

  return (
    <TalksContent
      clearPath={buildTalksPath()}
      continueCursor={result.continueCursor}
      description="There are no talks available at this time."
      filteredDescription="No talks match your current filters. Try adjusting your search or clearing filters."
      hasActiveFilters={Boolean(
        params.search ||
        format ||
        speakerSlugs?.length ||
        topicSlugs?.length ||
        params.featured === 'true'
      )}
      hasNextPage={!result.isDone}
      hasPrevPage={!!params.cursor}
      talks={result.talks}
    />
  );
}

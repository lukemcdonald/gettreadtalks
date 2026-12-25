import { Empty, EmptyDescription, EmptyTitle } from '@/components/ui';
import { SearchPageAnalytics } from '@/features/search/components/search-page-analytics';
import { SearchResultGroups } from '@/features/search/components/search-result-groups';
import { searchSite } from '@/features/search/queries/search-site';
import {
  SEARCH_PAGE_LIMIT,
  getSearchQuery,
  toSearchHits,
} from '@/features/search/utils';

export interface SearchPageParams {
  search?: string | string[];
}

interface SearchPageResultsProps {
  searchParams: Promise<SearchPageParams>;
}

export async function SearchPageResults({
  searchParams,
}: SearchPageResultsProps) {
  const params = await searchParams;
  const query = getSearchQuery(params.search);

  if (!query) {
    return (
      <Empty>
        <EmptyTitle>Search the library</EmptyTitle>
        <EmptyDescription>
          Find published talks, speakers, topics, collections, and clips.
        </EmptyDescription>
      </Empty>
    );
  }

  const results = await searchSite({
    limit: SEARCH_PAGE_LIMIT,
    query,
  });

  const hits = toSearchHits(results);

  return (
    <>
      <SearchPageAnalytics query={query} resultCount={hits.length} />
      {hits.length === 0 ? (
        <Empty>
          <EmptyTitle>No results</EmptyTitle>
          <EmptyDescription>
            Nothing published matches &ldquo;{query}&rdquo;. Try another search.
          </EmptyDescription>
        </Empty>
      ) : (
        <SearchResultGroups hits={hits} query={query} />
      )}
    </>
  );
}

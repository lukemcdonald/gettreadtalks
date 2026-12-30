'use client';

import type { CommandSearchItem, SearchHit } from '@/features/search/types';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { getSearchSelectionAnalytics } from '@/features/search/utils';
import { track } from '@/services/analytics';

export function trackSettledSearch({
  path,
  query,
  resultCount,
  source,
}: {
  path: string;
  query: string;
  resultCount: number;
  source: 'header' | 'page';
}) {
  track('search_performed', {
    path,
    query,
    result_count: resultCount,
    source,
  });

  if (resultCount > 0) {
    return;
  }

  track('search_no_results', {
    path,
    query,
    source,
  });
}

export function useHeaderSearchAnalytics({
  debouncedQuery,
  hitsLength,
  isPending,
  open,
}: {
  debouncedQuery: string;
  hitsLength: number;
  isPending: boolean;
  open: boolean;
}) {
  const pathname = usePathname();
  const trackedQuery = useRef('');

  useEffect(() => {
    if (!debouncedQuery) {
      trackedQuery.current = '';
      return;
    }

    // Reopening search shows the last results again, which is not a new search.
    if (!open || isPending || trackedQuery.current === debouncedQuery) {
      return;
    }

    trackedQuery.current = debouncedQuery;

    trackSettledSearch({
      path: pathname,
      query: debouncedQuery,
      resultCount: hitsLength,
      source: 'header',
    });
  }, [debouncedQuery, hitsLength, isPending, open, pathname]);

  function trackSelection({
    hits,
    item,
    query,
  }: {
    hits: SearchHit[];
    item: CommandSearchItem;
    query: string;
  }) {
    const selection = getSearchSelectionAnalytics({
      hits,
      itemValue: item.value,
      query,
    });

    if (!selection) {
      return;
    }

    track('search_result_selected', {
      ...selection,
      path: pathname,
      source: 'header',
    });
  }

  return { trackSelection };
}

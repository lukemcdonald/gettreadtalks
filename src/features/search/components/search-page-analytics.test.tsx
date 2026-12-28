import type { ComponentProps } from 'react';

import { expectTracked, expectTrackedTimes, mockedTrack, render } from '@/test';

import { SearchPageAnalytics } from './search-page-analytics';

describe('SearchPageAnalytics', () => {
  const MOCK_QUERY = 'grace';
  const MOCK_RESULT_COUNT = 4;

  function setup(
    props: Partial<ComponentProps<typeof SearchPageAnalytics>> = {}
  ) {
    return render(
      <SearchPageAnalytics
        query={MOCK_QUERY}
        resultCount={MOCK_RESULT_COUNT}
        {...props}
      />
    );
  }

  it('tracks a settled search on the results page', () => {
    setup();

    expectTrackedTimes(1);
    expectTracked('search_performed', {
      path: '/search',
      query: MOCK_QUERY,
      result_count: MOCK_RESULT_COUNT,
      source: 'page',
    });
  });

  it('also tracks no-results when the query has zero hits', () => {
    setup({ query: 'zzzz', resultCount: 0 });

    expectTrackedTimes(2);
    expectTracked('search_performed', {
      path: '/search',
      query: 'zzzz',
      result_count: 0,
      source: 'page',
    });
    expectTracked('search_no_results', {
      path: '/search',
      query: 'zzzz',
      source: 'page',
    });
  });

  it('does not track again when rerendered with the same search', () => {
    const { rerender } = setup();

    mockedTrack().mockClear();
    rerender(
      <SearchPageAnalytics query={MOCK_QUERY} resultCount={MOCK_RESULT_COUNT} />
    );

    expectTrackedTimes(0);
  });
});

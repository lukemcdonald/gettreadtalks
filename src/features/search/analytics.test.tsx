import { expectTrackedTimes, renderHook } from '@/test';

import { useHeaderSearchAnalytics } from './analytics';

describe('useHeaderSearchAnalytics', () => {
  it('tracks a search once, even after closing and reopening', () => {
    const search = {
      debouncedQuery: 'grace',
      hitsLength: 3,
      isPending: false,
      open: true,
    };
    const { rerender } = renderHook(useHeaderSearchAnalytics, {
      initialProps: search,
    });

    rerender({ ...search, open: false });
    rerender(search);
    expectTrackedTimes(1);

    rerender({ ...search, debouncedQuery: 'mercy' });
    expectTrackedTimes(2);
  });
});

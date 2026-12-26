import { describe, expect, it, render, screen } from '@/test';

import { useActiveFilterCount } from './use-active-filter-count';

function FilterCount() {
  return <output>{useActiveFilterCount()}</output>;
}

describe('useActiveFilterCount', () => {
  it('counts filters but not search, sort or remembered pages', () => {
    render(<FilterCount />, {
      searchParams:
        'topics=grace&search=faith&sort=recent&prevCursor=p2&prevCursor=p3&cursor=p4',
    });

    expect(screen.getByRole('status').textContent).toBe('1');
  });
});

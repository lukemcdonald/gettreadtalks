import { render, screen } from '@/test';

import { TalksContent } from './talks-content';

describe('TalksContent', () => {
  function setup(hasActiveFilters: boolean) {
    return render(
      <TalksContent
        clearPath="/topics/grace"
        continueCursor=""
        description="No talks in this topic yet."
        filteredDescription="No talks in this topic match your search."
        hasActiveFilters={hasActiveFilters}
        hasNextPage={false}
        hasPrevPage={false}
        talks={[]}
      />
    );
  }

  it('shows the description when nothing is filtered', () => {
    setup(false);

    expect(screen.getByText('No talks in this topic yet.')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Clear all filters' })
    ).not.toBeInTheDocument();
  });

  it('shows the filtered description and clears back to the given path', async () => {
    const { click, router } = setup(true);

    expect(
      screen.getByText('No talks in this topic match your search.')
    ).toBeVisible();

    await click(screen.getByRole('button', { name: 'Clear all filters' }));

    expect(router.push).toHaveBeenCalledWith('/topics/grace');
  });
});

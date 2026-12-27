import { render, screen } from '@/test';

import { TopicContent } from './topic-content';

describe('TopicContent', () => {
  function setup(hasActiveFilters: boolean) {
    return render(
      <TopicContent
        continueCursor=""
        hasActiveFilters={hasActiveFilters}
        hasNextPage={false}
        hasPrevPage={false}
        talks={[]}
        topicSlug="grace"
      />
    );
  }

  it('says the topic has no talks when nothing is searched', () => {
    setup(false);

    expect(screen.getByText('No talks in this topic yet.')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Clear all filters' })
    ).not.toBeInTheDocument();
  });

  it('says the search matched nothing and clears it back to the topic', async () => {
    const { click, router } = setup(true);

    expect(
      screen.getByText('No talks in this topic match your search.')
    ).toBeVisible();

    await click(screen.getByRole('button', { name: 'Clear all filters' }));

    expect(router.push).toHaveBeenCalledWith('/topics/grace');
  });
});

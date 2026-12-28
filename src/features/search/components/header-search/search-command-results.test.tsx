import type { CommandSearchGroup } from '@/features/search/types';

import { VIEW_ALL_SEARCH_GROUP } from '@/features/search/utils';
import { render, screen } from '@/test';

import { SearchCommand } from './search-command';
import { SearchCommandResults } from './search-command-results';

describe('SearchCommandResults', () => {
  const MOCK_GROUPS: CommandSearchGroup[] = [
    {
      items: [
        {
          href: '/talks/john-doe/romans-8',
          label: 'Romans 8',
          scripture: 'Romans 8:28',
          subtitle: 'John Doe',
          value: 'talk1',
        },
      ],
      value: 'Talks',
    },
    {
      items: [
        {
          href: '/search?search=grace',
          label: 'View all results',
          value: VIEW_ALL_SEARCH_GROUP,
        },
      ],
      value: VIEW_ALL_SEARCH_GROUP,
    },
  ];

  function setup(groups: CommandSearchGroup[]) {
    const onSelect = vi.fn();

    return {
      onSelect,
      ...render(
        <SearchCommand groups={groups} onInputValueChange={vi.fn()} value="">
          <SearchCommandResults groups={groups} onSelect={onSelect} />
        </SearchCommand>
      ),
    };
  }

  it('shows an empty message only when there are no groups', () => {
    setup([]);

    expect(screen.getByText('No results')).toBeInTheDocument();
  });

  it('omits a group label for view all and selects a result', async () => {
    const { click, onSelect } = setup(MOCK_GROUPS);

    expect(screen.queryByText('No results')).not.toBeInTheDocument();
    expect(screen.getByText('Talks')).toBeInTheDocument();
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Romans 8:28')).toBeInTheDocument();
    expect(screen.queryByText(VIEW_ALL_SEARCH_GROUP)).not.toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'View all results' })
    ).toBeInTheDocument();

    await click(screen.getByRole('option', { name: /romans 8/iu }));

    expect(onSelect).toHaveBeenCalledWith(MOCK_GROUPS[0]?.items[0]);

    await click(screen.getByRole('option', { name: 'View all results' }));

    expect(onSelect).toHaveBeenCalledWith(MOCK_GROUPS[1]?.items[0]);
    expect(onSelect).toHaveBeenCalledTimes(2);
  });
});

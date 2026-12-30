import { fireEvent, render, screen, within } from '@/test';

import { ComboboxMultiFilter } from './combobox-multi-filter';
import { MobileFilterDrawer } from './mobile-filter-drawer';
import { SearchInput } from './search-input';
import { SelectFilter } from './select-filter';
import { SortSelect } from './sort-select';

const options = [
  { label: 'John Bunyan', value: 'john-bunyan' },
  { label: 'John Owen', value: 'john-owen' },
];

function Filters() {
  return (
    <>
      <SearchInput label="Search" placeholder="Search talks..." />
      <ComboboxMultiFilter
        label="Speakers"
        name="speakers"
        options={options}
        placeholder="All Speakers"
      />
      <SelectFilter label="Format" name="format" options={options} />
      <SortSelect label="Sort by" options={options} />
    </>
  );
}

describe('filters', () => {
  it.each(['Search', 'Speakers', 'Format', 'Sort by'])(
    'ties the %s label to its own field when the page has two copies',
    (label) => {
      render(
        <>
          <div data-testid="sidebar">
            <Filters />
          </div>
          <div data-testid="drawer">
            <Filters />
          </div>
        </>
      );

      for (const testId of ['sidebar', 'drawer']) {
        const container = screen.getByTestId(testId);
        const { control } =
          within(container).getByText<HTMLLabelElement>(label);

        expect(container).toContainElement(control);
      }
    }
  );

  it('shows the default sort when the URL has an unknown one', () => {
    render(<SortSelect label="Sort by" options={options} />, {
      searchParams: 'sort=popular',
    });

    expect(screen.getByRole('combobox', { name: 'Sort by' })).toHaveTextContent(
      'John Bunyan'
    );
  });

  it('keeps a filter that is still loading when another one changes', async () => {
    const { click, router } = render(<Filters />, { pathname: '/talks' });

    await click(screen.getByRole('combobox', { name: 'Format' }));
    await click(await screen.findByRole('option', { name: 'John Owen' }));
    await click(screen.getByRole('combobox', { name: 'Sort by' }));
    await click(await screen.findByRole('option', { name: 'John Owen' }));

    expect(router.push).toHaveBeenLastCalledWith(
      '/talks?format=john-owen&sort=john-owen',
      undefined
    );
  });

  it('types into one box and lists the matches', async () => {
    const { type } = render(
      <ComboboxMultiFilter
        label="Speakers"
        name="speakers"
        options={options}
        placeholder="All Speakers"
      />
    );
    const input = screen.getByRole('combobox', { name: 'Speakers' });

    await type(input, 'bun');

    expect(await screen.findByRole('option')).toHaveTextContent('John Bunyan');
    expect(input).toHaveValue('bun');
    expect(
      screen.queryByPlaceholderText('Search speakers...')
    ).not.toBeInTheDocument();
  });

  it('lists every option when tapped in the mobile drawer', async () => {
    const { click } = render(
      <MobileFilterDrawer>
        <ComboboxMultiFilter
          label="Speakers"
          name="speakers"
          options={options}
          placeholder="All Speakers"
        />
      </MobileFilterDrawer>
    );

    await click(screen.getByRole('button', { name: 'Filters' }));

    const input = await screen.findByRole('combobox', { name: 'Speakers' });
    const touch = { clientX: 0, clientY: 0, identifier: 0, target: input };

    fireEvent.touchStart(input, { changedTouches: [touch], touches: [touch] });
    fireEvent.touchEnd(input, { changedTouches: [touch] });

    expect(await screen.findAllByRole('option')).toHaveLength(options.length);
  });
});

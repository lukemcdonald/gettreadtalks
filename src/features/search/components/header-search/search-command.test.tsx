import { render, screen } from '@/test';

import { SearchCommand, SearchCommandField } from './search-command';

describe('SearchCommandField', () => {
  it('focuses the input when the search icon is pressed', async () => {
    const { click } = render(
      <SearchCommand groups={[]} onInputValueChange={() => {}} value="">
        <SearchCommandField isLoading={false} />
      </SearchCommand>
    );
    const input = screen.getByRole('combobox', {
      name: 'Search talks, speakers, topics, and more',
    });
    const field = input.closest('label');

    if (!(field instanceof HTMLLabelElement)) {
      throw new TypeError('Search field should wrap the input in a label');
    }

    const icon = field.querySelector('svg');

    if (!(icon instanceof SVGElement)) {
      throw new TypeError('Search field should include a search icon');
    }

    input.blur();
    await click(icon);

    expect(input).toHaveFocus();
  });
});

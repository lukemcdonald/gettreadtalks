import { render, screen } from '@/test';

import { useFilterParam } from './use-filter-param';

function FilterButton({ name, value }: { name: string; value: string }) {
  const { update } = useFilterParam(name);

  return (
    <button onClick={() => update(value)} type="button">
      {name}
    </button>
  );
}

describe('useFilterParam', () => {
  it('keeps the first change when a second follows before the page loads', async () => {
    const { click, router } = render(
      <>
        <FilterButton name="format" value="sermon" />
        <FilterButton name="sort" value="recent" />
      </>,
      { pathname: '/talks' }
    );

    await click(screen.getByRole('button', { name: 'format' }));
    await click(screen.getByRole('button', { name: 'sort' }));

    expect(router.push).toHaveBeenLastCalledWith(
      '/talks?format=sermon&sort=recent',
      undefined
    );
  });
});

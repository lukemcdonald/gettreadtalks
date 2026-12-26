import { describe, expect, it, render, screen, userEvent } from '@/test';

import { Pagination } from './pagination';

async function press(name: 'Next' | 'Previous', searchParams: string) {
  const { router } = render(
    <Pagination
      continueCursor="next"
      hasNextPage
      hasPrevPage={new URLSearchParams(searchParams).has('cursor')}
      itemCount={20}
    />,
    { pathname: '/talks', searchParams }
  );

  await userEvent.click(screen.getByRole('button', { name }));

  return router.push.mock.lastCall?.[0];
}

describe('Pagination', () => {
  it.each([
    [
      'page 4',
      'prevCursor=p2&prevCursor=p3&cursor=p4',
      '?prevCursor=p2&cursor=p3',
    ],
    ['page 3', 'prevCursor=p2&cursor=p3', '?cursor=p2'],
    ['page 2 with a filter', 'sort=recent&cursor=p2', '?sort=recent'],
  ])('goes back one page from %s', async (_name, searchParams, expected) => {
    expect(await press('Previous', searchParams)).toBe(expected);
  });

  it('returns to the plain address from page 2', async () => {
    const url = await press('Previous', 'cursor=p2');

    expect(url).not.toContain('?');
  });

  it.each([
    ['page 1', '', '?cursor=next'],
    [
      'page 3 with a filter',
      'sort=recent&prevCursor=p2&cursor=p3',
      '?sort=recent&prevCursor=p2&prevCursor=p3&cursor=next',
    ],
    ['page 1 with leftover history', 'prevCursor=old', '?cursor=next'],
  ])('remembers the earlier pages from %s', async (_name, params, expected) => {
    expect(await press('Next', params)).toBe(expected);
  });
});

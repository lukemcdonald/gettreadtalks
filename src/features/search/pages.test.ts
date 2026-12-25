import { describe, expect, it } from '@/test';

import { getPageHits } from './pages';

function searchPages(query: string, isSignedIn = false) {
  return getPageHits({ isSignedIn, query }).map((hit) => hit.href);
}

describe('getPageHits', () => {
  it.each([
    { expected: ['/beliefs'], query: 'beliefs' },
    { expected: ['/beliefs'], query: ' BEL ' },
    { expected: ['/ai'], query: 'mcp' },
    { expected: ['/ai'], query: 'use ai' },
    { expected: ['/collections'], query: 'series' },
    { expected: [], query: 'beliefs grace' },
    { expected: [], query: 'eliefs' },
    { expected: [], query: ' ' },
  ])('matches "$query" to $expected', ({ expected, query }) => {
    expect(searchPages(query)).toEqual(expected);
  });

  it('finds account pages only when signed in', () => {
    const queries = ['favorites', 'finished', 'settings'];

    expect(queries.flatMap((query) => searchPages(query))).toEqual([]);
    expect(queries.flatMap((query) => searchPages(query, true))).toEqual([
      '/account/favorites',
      '/account/finished',
      '/account',
    ]);
  });
});

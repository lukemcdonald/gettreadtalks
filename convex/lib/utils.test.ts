import type { PaginationOptions } from 'convex/server';

import {
  loadFullPage,
  loadUntilFull,
  paginateArray,
  slugify,
  toPublicTalk,
} from './utils';

describe('toPublicTalk', () => {
  it('drops every admin-only field', () => {
    expect(
      toPublicTalk({
        detailSuggestions: { status: 'ready' },
        draftStudy: 'Study draft.',
        draftSummary: 'Summary draft.',
        generationRunId: 'run_1',
        title: 'Grace Abounding',
      })
    ).toEqual({ title: 'Grace Abounding' });
  });
});

describe('slugify', () => {
  it('returns empty for missing text', () => {
    expect(slugify(null)).toBe('');
    expect(slugify('')).toBe('');
  });

  it('slugifies a title', () => {
    expect(slugify('Hello World')).toBe('hello-world');
  });

  it('keeps accented letters as plain ones', () => {
    expect(slugify('Café Señor')).toBe('cafe-senor');
  });

  it('strips punctuation and extra separators', () => {
    expect(slugify('  The Cross: A Study -- Part 1  ')).toBe(
      'the-cross-a-study-part-1'
    );
  });
});

describe('paginateArray', () => {
  it('returns the first page and a continuation cursor', () => {
    expect(paginateArray(['a', 'b', 'c'], null, 2)).toEqual({
      continueCursor: '2',
      isDone: false,
      page: ['a', 'b'],
    });
  });

  it('returns the last page and marks done', () => {
    expect(paginateArray(['a', 'b', 'c'], '2', 2)).toEqual({
      continueCursor: '',
      isDone: true,
      page: ['c'],
    });
  });
});

describe('loadFullPage', () => {
  function pageOf(items: string[]) {
    return (opts: { cursor: string | null; numItems: number }) =>
      Promise.resolve(paginateArray(items, opts.cursor, opts.numItems));
  }

  it('reads past short pages until the page is full', async () => {
    const items = ['drop', 'keep-a', 'drop', 'keep-b', 'keep-c'];
    const loadKept = async (opts: PaginationOptions) => {
      const result = await pageOf(items)(opts);

      return {
        ...result,
        page: result.page.filter((row) => row.startsWith('keep')),
      };
    };
    const first = await loadFullPage(loadKept, {
      cursor: null,
      numItems: 2,
    });

    expect(first.page).toEqual(['keep-a', 'keep-b']);
    expect(first.isDone).toBe(false);

    const second = await loadFullPage(loadKept, {
      cursor: first.continueCursor,
      numItems: 2,
    });

    expect(second).toEqual({
      continueCursor: '',
      isDone: true,
      page: ['keep-c'],
    });
  });

  it('follows the cursor when one read cannot hold the requested rows', async () => {
    const items = Array.from({ length: 1001 }, (_, index) => String(index));
    let reads = 0;
    const result = await loadFullPage(
      (opts) => {
        reads += 1;

        expect(opts.numItems).toBeLessThanOrEqual(1000);
        expect(Number.isFinite(opts.numItems)).toBe(true);

        return Promise.resolve(
          paginateArray(items, opts.cursor, opts.numItems)
        );
      },
      {
        cursor: null,
        numItems: Number.POSITIVE_INFINITY,
      }
    );

    expect(reads).toBeGreaterThan(1);
    expect(result.isDone).toBe(true);
    expect(result.page).toEqual(items);
  });

  it('reads an unbounded list past the single-page cap', async () => {
    const total = 51;
    let reads = 0;
    const result = await loadFullPage(
      () => {
        reads += 1;
        const isDone = reads === total;

        return Promise.resolve({
          continueCursor: isDone ? '' : `page-${reads}`,
          isDone,
          page: [String(reads)],
        });
      },
      {
        cursor: null,
        numItems: Number.POSITIVE_INFINITY,
      }
    );

    expect(reads).toBe(total);
    expect(result.isDone).toBe(true);
    expect(result.page).toHaveLength(total);
  });

  it('reads the next page when a filtered page is empty', async () => {
    const seen: PaginationOptions[] = [];
    const result = await loadFullPage(
      (opts) => {
        seen.push(opts);

        return Promise.resolve(
          seen.length === 1
            ? { continueCursor: 'next', isDone: false, page: [] }
            : { continueCursor: '', isDone: true, page: ['keep'] }
        );
      },
      {
        cursor: null,
        maximumBytesRead: 2048,
        numItems: 1,
      }
    );

    expect(seen).toEqual([
      { cursor: null, maximumBytesRead: 2048, numItems: 1 },
      { cursor: 'next', maximumBytesRead: 2048, numItems: 1 },
    ]);
    expect(result).toEqual({
      continueCursor: '',
      isDone: true,
      page: ['keep'],
    });
  });

  it('stops at the read cap and returns the cursor to go on from', async () => {
    const seen: { cursor: string | null; maximumBytesRead?: number }[] = [];
    const result = await loadFullPage(
      (opts) => {
        seen.push(opts);

        return Promise.resolve({
          continueCursor: `page-${seen.length}`,
          isDone: false,
          page: [],
        });
      },
      {
        cursor: null,
        maximumBytesRead: 2048,
        numItems: 3,
      }
    );

    expect(seen[0]).toMatchObject({
      cursor: null,
      maximumBytesRead: 2048,
      numItems: 3,
    });
    expect(seen[1]).toMatchObject({
      cursor: 'page-1',
      maximumBytesRead: 2048,
    });
    expect(result.page).toEqual([]);
    expect(result.isDone).toBe(false);
    expect(result.continueCursor).toBe(`page-${seen.length}`);
  });
});

describe('loadUntilFull', () => {
  async function* numbers() {
    yield* [1, 2, 3, 4, 5];
  }

  it('reads past rejected rows until the page is full', async () => {
    const page = await loadUntilFull(numbers(), (value) => value % 2 === 0, 2);

    expect(page).toEqual([2, 4]);
  });

  it('stops when the source ends even if every row was rejected', async () => {
    const page = await loadUntilFull(numbers(), (value) => value > 10, 2);

    expect(page).toEqual([]);
  });
});

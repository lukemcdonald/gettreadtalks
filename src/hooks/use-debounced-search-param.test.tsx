import type { ReactNode } from 'react';

import { act, createTestRouter, renderHook, RouterProvider } from '@/test';

import { useDebouncedSearchParam } from './use-debounced-search-param';

const DELAY = 300;

describe('useDebouncedSearchParam', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function setup(search: string) {
    const router = createTestRouter();
    let searchParams = new URLSearchParams({ search });

    function wrapper({ children }: { children: ReactNode }) {
      return (
        <RouterProvider
          params={{}}
          pathname="/talks"
          router={router}
          searchParams={searchParams}
        >
          {children}
        </RouterProvider>
      );
    }

    const { rerender, result } = renderHook(
      () => useDebouncedSearchParam('search', DELAY),
      { wrapper }
    );

    function clearUrl() {
      searchParams = new URLSearchParams();
      rerender();
    }

    function edit(value: string) {
      act(() => {
        result.current[1](value);
      });
      act(() => {
        vi.advanceTimersByTime(DELAY);
      });
    }

    return { clearUrl, edit, result, router };
  }

  it('searches for the trimmed text once typing stops', () => {
    const { edit, router } = setup('grace');

    edit('mercy ');

    expect(router.push).toHaveBeenCalledExactlyOnceWith('/talks?search=mercy', {
      scroll: false,
    });
  });

  it('stays cleared after a search that ended in a space', () => {
    const { clearUrl, edit, result, router } = setup('grace');

    edit('grace ');
    clearUrl();
    act(() => {
      vi.advanceTimersByTime(DELAY);
    });

    expect(result.current[0]).toBe('');
    expect(router.push).not.toHaveBeenCalled();
  });
});

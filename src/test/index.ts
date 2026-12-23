import type { RouterOptions } from './router';
import type { RenderOptions as RtlRenderOptions } from '@testing-library/react';
import type { Options as UserEventOptions } from '@testing-library/user-event';
import type { ReactElement, ReactNode } from 'react';

import { render as rtlRender } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';

import { ToastProvider } from '@/components/ui';

import { createTestRouter, RouterProvider } from './router';

export { expectTracked, expectTrackedTimes, mockedTrack } from './analytics';
export * from '@testing-library/react';
export { default as userEvent } from '@testing-library/user-event';
export {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  test,
  vi,
} from 'vitest';

export type { RouterOptions, TestRouter } from './router';

export type RenderOptions = Omit<RtlRenderOptions, 'wrapper'> &
  RouterOptions & {
    userEvent?: UserEventOptions;
  };

export type TestProps<T> = Partial<T> & Record<`data-${string}`, string>;

/**
 * Renders under Next's real router contexts and the real toast provider.
 * `router` holds the `vi.fn()` methods `useRouter()` returns.
 */
export function render(
  ui: ReactElement,
  {
    params = {},
    pathname = '/',
    searchParams,
    userEvent: userEventOptions,
    ...options
  }: RenderOptions = {}
) {
  const router = createTestRouter();
  const routerValues = {
    params,
    pathname,
    router,
    searchParams: new URLSearchParams(searchParams),
  };

  function Providers({ children }: { children: ReactNode }) {
    return createElement(
      RouterProvider,
      routerValues,
      createElement(ToastProvider, null, children)
    );
  }

  const result = rtlRender(ui, { ...options, wrapper: Providers });
  const user = userEvent.setup(userEventOptions);

  return { ...result, ...user, router };
}

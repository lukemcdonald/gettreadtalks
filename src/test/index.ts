import type { RouterOptions } from './router';
import type { RenderOptions as RtlRenderOptions } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';

import { render as rtlRender } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';

import { ToastProvider } from '@/components/ui';

import { createTestRouter, RouterProvider } from './router';

export { expectTracked, expectTrackedTimes, mockedTrack } from './analytics';
export { server } from './msw';
export { createTestRouter, RouterProvider } from './router';
export {
  act,
  fireEvent,
  renderHook,
  screen,
  within,
} from '@testing-library/react';
export { default as userEvent } from '@testing-library/user-event';

export { http, HttpResponse } from 'msw';

export type RenderOptions = Omit<RtlRenderOptions, 'wrapper'> & RouterOptions;

export function render(
  ui: ReactElement,
  { pathname = '/', searchParams, ...options }: RenderOptions = {}
) {
  const router = createTestRouter();
  const routerValues = {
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
  const user = userEvent.setup();

  return { ...result, ...user, router };
}

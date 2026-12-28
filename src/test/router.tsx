// Next's real navigation contexts, so `useRouter`, `usePathname`,
// and `useSearchParams` run unmocked. These are Next internals;
// a Next upgrade that moves them only needs this file fixed.
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import type { ReactNode } from 'react';

import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  PathnameContext,
  SearchParamsContext,
} from 'next/dist/shared/lib/hooks-client-context.shared-runtime';

export interface RouterOptions {
  pathname?: string;
  searchParams?: ConstructorParameters<typeof URLSearchParams>[0];
}

export function createTestRouter() {
  return {
    back: vi.fn(),
    bfcacheId: '_b_0_',
    forward: vi.fn(),
    prefetch: vi.fn(),
    push: vi.fn(),
    refresh: vi.fn(),
    replace: vi.fn(),
  } satisfies AppRouterInstance;
}

export type TestRouter = ReturnType<typeof createTestRouter>;

export function RouterProvider({
  children,
  pathname,
  router,
  searchParams,
}: {
  children?: ReactNode;
  pathname: string;
  router: TestRouter;
  searchParams: URLSearchParams;
}) {
  return (
    <AppRouterContext value={router}>
      <PathnameContext value={pathname}>
        <SearchParamsContext value={searchParams}>
          {children}
        </SearchParamsContext>
      </PathnameContext>
    </AppRouterContext>
  );
}

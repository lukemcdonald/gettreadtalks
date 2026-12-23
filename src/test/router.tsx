// Next's real navigation contexts, so `useRouter`, `usePathname`,
// `useSearchParams`, and `useParams` run unmocked. These are Next internals;
// a Next upgrade that moves them only needs this file fixed.
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import type { ReactNode } from 'react';
import type { Mock } from 'vitest';

import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  PathnameContext,
  PathParamsContext,
  SearchParamsContext,
} from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import { vi } from 'vitest';

export interface RouterOptions {
  params?: Record<string, string | string[]>;
  pathname?: string;
  searchParams?: ConstructorParameters<typeof URLSearchParams>[0];
}

export type TestRouter = AppRouterInstance & {
  back: Mock<AppRouterInstance['back']>;
  forward: Mock<AppRouterInstance['forward']>;
  prefetch: Mock<AppRouterInstance['prefetch']>;
  push: Mock<AppRouterInstance['push']>;
  refresh: Mock<AppRouterInstance['refresh']>;
  replace: Mock<AppRouterInstance['replace']>;
};

export function createTestRouter(): TestRouter {
  return {
    back: vi.fn(),
    bfcacheId: '_b_0_',
    forward: vi.fn(),
    prefetch: vi.fn(),
    push: vi.fn(),
    refresh: vi.fn(),
    replace: vi.fn(),
  };
}

export function RouterProvider({
  children,
  params,
  pathname,
  router,
  searchParams,
}: {
  children?: ReactNode;
  params: Record<string, string | string[]>;
  pathname: string;
  router: TestRouter;
  searchParams: URLSearchParams;
}) {
  return (
    <AppRouterContext value={router}>
      <PathnameContext value={pathname}>
        <SearchParamsContext value={searchParams}>
          <PathParamsContext value={params}>{children}</PathParamsContext>
        </SearchParamsContext>
      </PathnameContext>
    </AppRouterContext>
  );
}

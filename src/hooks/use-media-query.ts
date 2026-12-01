'use client';

import { useSyncExternalStore } from 'react';

const BREAKPOINTS = {
  '2xl': 1536,
  '3xl': 1600,
  '4xl': 2000,
  lg: 1024,
  md: 800,
  sm: 640,
  xl: 1280,
} as const;

type Breakpoint = keyof typeof BREAKPOINTS;

/** `lg` matches at or above the breakpoint; `max-md` matches below it. */
type BreakpointQuery = Breakpoint | `max-${Breakpoint}`;

function toMediaQuery(query: BreakpointQuery): string {
  if (query.startsWith('max-')) {
    return `(max-width: ${BREAKPOINTS[query.slice(4) as Breakpoint] - 1}px)`;
  }

  return `(min-width: ${BREAKPOINTS[query as Breakpoint]}px)`;
}

/** False so SSR/hydration never read `window`; the client snapshot updates after mount. */
function getServerSnapshot(): boolean {
  return false;
}

export function useMediaQuery(query: BreakpointQuery): boolean {
  const mediaQuery = toMediaQuery(query);

  return useSyncExternalStore(
    // oxlint-disable-next-line promise/prefer-await-to-callbacks -- matchMedia subscribe API
    (callback) => {
      const mql = window.matchMedia(mediaQuery);
      mql.addEventListener('change', callback);
      return () => mql.removeEventListener('change', callback);
    },
    () => window.matchMedia(mediaQuery).matches,
    getServerSnapshot
  );
}

export function useIsMobile(): boolean {
  return useMediaQuery('max-md');
}

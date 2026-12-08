'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

import { saveListQuery } from './list-return-path';

/** Records the current Manage list URL so editors can link back to it. */
export function ListReturnPathRecorder() {
  const pathname = usePathname();
  const query = useSearchParams().toString();

  useEffect(() => {
    saveListQuery(query ? `${pathname}?${query}` : pathname);
  }, [pathname, query]);

  return null;
}

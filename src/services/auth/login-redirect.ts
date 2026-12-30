import { headers } from 'next/headers';

import { getLoginRedirect } from '@/lib/entities/paths';
import { getSafeRedirect } from '@/utils';

/** The login page, set to return to the page being opened. */
export async function resolveLoginRedirect(fallbackPath: string) {
  const headerList = await headers();

  return getLoginRedirect(
    getSafeRedirect(headerList.get('x-pathname'), fallbackPath)
  );
}

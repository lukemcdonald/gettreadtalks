'use client';

import type { AdminEntity } from '@/lib/entities/paths';

import { useSyncExternalStore } from 'react';

import { buildAdminListPath } from '@/lib/entities/paths';

import { resolveListReturnPath } from './list-return-path';

function subscribe() {
  return () => {};
}

/** The editor back link: the list the admin left, or the bare list on the server and in a fresh tab. */
export function useListReturnPath(entity: AdminEntity) {
  return useSyncExternalStore(
    subscribe,
    () => resolveListReturnPath(entity),
    () => buildAdminListPath(entity)
  );
}

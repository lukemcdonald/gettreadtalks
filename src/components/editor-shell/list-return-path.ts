import type { AdminEntity } from '@/lib/entities/paths';

import { ADMIN_LIST_PATHS, buildAdminListPath } from '@/lib/entities/paths';

const STORAGE_PREFIX = 'manage-list:';
const LIST_PATH_PATTERN = /^\/manage\/(?<entity>[a-z]+)(?:\/(?<sub>[a-z]+))?$/u;
const TALK_SUB_LISTS = new Set(['studies', 'transcripts']);

function getListEntity(pathname: string): AdminEntity | null {
  const groups = LIST_PATH_PATTERN.exec(pathname)?.groups;
  const entity = groups?.entity;

  if (!(entity && entity in ADMIN_LIST_PATHS)) {
    return null;
  }

  // Studies and Transcripts are talk lists; `/manage/talks/new` is not a list.
  if (groups.sub && !(entity === 'talks' && TALK_SUB_LISTS.has(groups.sub))) {
    return null;
  }

  return entity as AdminEntity;
}

/** Remembers a Manage list's path and query for the editor's back link, per browser tab. */
export function saveListQuery(pathWithQuery: string) {
  const entity = getListEntity(pathWithQuery.split('?')[0] ?? '');

  if (!entity) {
    return;
  }

  try {
    sessionStorage.setItem(`${STORAGE_PREFIX}${entity}`, pathWithQuery);
  } catch {
    // Storage can be blocked; the back link then uses the bare list path.
  }
}

export function resolveListReturnPath(entity: AdminEntity) {
  try {
    return (
      sessionStorage.getItem(`${STORAGE_PREFIX}${entity}`) ??
      buildAdminListPath(entity)
    );
  } catch {
    return buildAdminListPath(entity);
  }
}

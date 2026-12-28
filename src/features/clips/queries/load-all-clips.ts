import type { StatusFilterType } from '@/lib/entities/types';

import { api } from '@/convex/_generated/api';
import { fetchAuthQuery } from '@/services/auth/server';

interface LoadAllClipsProps {
  cursor?: string;
  search?: string;
  status: StatusFilterType;
}

export async function loadAllClips({
  cursor,
  search,
  status,
}: LoadAllClipsProps) {
  const result = await fetchAuthQuery(api.clips.listAllClips, {
    paginationOpts: { cursor: cursor ?? null, numItems: 50 },
    search,
    status,
  });

  return {
    clips: result.page,
    continueCursor: result.continueCursor,
    isDone: result.isDone,
  };
}

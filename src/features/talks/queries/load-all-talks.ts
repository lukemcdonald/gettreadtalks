import type { StatusFilterType } from '@/lib/entities/types';

import { api } from '@/convex/_generated/api';
import { fetchAuthQuery } from '@/services/auth/server';

interface LoadAllTalksProps {
  cursor?: string;
  search?: string;
  status: StatusFilterType;
}

export async function loadAllTalks({
  cursor,
  search,
  status,
}: LoadAllTalksProps) {
  const result = await fetchAuthQuery(api.talks.listAllTalks, {
    paginationOpts: { cursor: cursor ?? null, numItems: 50 },
    search,
    status,
  });

  return {
    continueCursor: result.continueCursor,
    isDone: result.isDone,
    talks: result.page,
  };
}

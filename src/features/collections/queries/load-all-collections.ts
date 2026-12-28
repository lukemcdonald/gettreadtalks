import { api } from '@/convex/_generated/api';
import { fetchAuthQuery } from '@/services/auth/server';

interface LoadAllCollectionsProps {
  cursor?: string;
  search?: string;
  status?: 'all' | 'draft' | 'published';
}

export async function loadAllCollections({
  cursor,
  search,
  status,
}: LoadAllCollectionsProps) {
  const result = await fetchAuthQuery(api.collections.listAllCollections, {
    paginationOpts: { cursor: cursor ?? null, numItems: 50 },
    search,
    status,
  });

  return {
    collections: result.page,
    continueCursor: result.continueCursor,
    isDone: result.isDone,
  };
}

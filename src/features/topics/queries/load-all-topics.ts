import { api } from '@/convex/_generated/api';
import { fetchAuthQuery } from '@/services/auth/server';

interface LoadAllTopicsProps {
  cursor?: string;
  search?: string;
}

export async function loadAllTopics({ cursor, search }: LoadAllTopicsProps) {
  const result = await fetchAuthQuery(api.topics.listAllTopics, {
    paginationOpts: { cursor: cursor ?? null, numItems: 50 },
    search,
  });

  return {
    continueCursor: result.continueCursor,
    isDone: result.isDone,
    topics: result.page,
  };
}

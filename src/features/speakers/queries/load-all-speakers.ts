import { api } from '@/convex/_generated/api';
import { fetchAuthQuery } from '@/services/auth/server';

interface LoadAllSpeakersProps {
  cursor?: string;
  search?: string;
  status?: 'all' | 'draft' | 'published';
}

export async function loadAllSpeakers({
  cursor,
  search,
  status,
}: LoadAllSpeakersProps) {
  const result = await fetchAuthQuery(api.speakers.listAllSpeakers, {
    paginationOpts: { cursor: cursor ?? null, numItems: 50 },
    search,
    status,
  });

  return {
    continueCursor: result.continueCursor,
    isDone: result.isDone,
    speakers: result.page,
  };
}

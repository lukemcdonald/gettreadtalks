import { fetchQuery } from 'convex/nextjs';
import { cacheLife, cacheTag } from 'next/cache';

import { api } from '@/convex/_generated/api';
import { loadFullPage } from '@/convex/lib/utils';
import { speakerRoles } from '@/convex/model/speakers/validators';

type SortOption = 'alphabetical' | 'featured';

interface GetSpeakersProps {
  limit?: number;
  role?: string;
  search?: string;
  sort?: string;
}

/** Takes every argument, so equal requests share one cache entry. */
async function loadSpeakerCatalog(args: {
  limit: number | null;
  role: (typeof speakerRoles)[number] | null;
  search: string;
  sort: SortOption;
}) {
  'use cache';
  cacheLife('hours');
  cacheTag('speakers');

  return await loadFullPage(
    (paginationOpts) =>
      fetchQuery(api.speakers.listSpeakers, {
        paginationOpts,
        role: args.role ?? undefined,
        search: args.search || undefined,
        sort: args.sort,
      }),
    (speakers) => speakers,
    {
      cursor: null,
      numItems: args.limit ?? Number.POSITIVE_INFINITY,
    }
  );
}

/** `role` comes from the URL, so drop any value that isn't an option. */
function parseSpeakerRole(role?: string) {
  return speakerRoles.find((speakerRole) => speakerRole === role) ?? null;
}

export async function loadSpeakers({
  limit,
  role,
  search,
  sort,
}: GetSpeakersProps = {}) {
  const result = await loadSpeakerCatalog({
    limit: limit ?? null,
    role: parseSpeakerRole(role),
    search: search ?? '',
    sort: sort === 'featured' ? 'featured' : 'alphabetical',
  });

  return {
    continueCursor: result.continueCursor,
    isDone: result.isDone,
    speakers: result.page,
  };
}

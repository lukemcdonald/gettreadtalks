'use cache';

import { fetchQuery } from 'convex/nextjs';
import { cacheLife, cacheTag } from 'next/cache';

import { PUBLIC_LISTING_PAGE_SIZE } from '@/constants/ui';
import { api } from '@/convex/_generated/api';
import { loadFullPage } from '@/convex/lib/utils';

interface LoadClipsProps {
  cursor?: string;
  limit?: number;
  search?: string;
  speakerSlugs?: string[];
}

/** Defaults to one public listing page, sorted by most recent. */
export async function loadClips(args?: LoadClipsProps) {
  cacheLife('hours');
  cacheTag('clips');

  const {
    cursor,
    limit = PUBLIC_LISTING_PAGE_SIZE,
    search,
    speakerSlugs,
  } = args ?? {};
  const result = await loadFullPage(
    (paginationOpts) =>
      fetchQuery(api.clips.listClips, {
        paginationOpts,
        search,
        sort: 'recent',
        speakerSlugs,
      }),
    {
      cursor: cursor ?? null,
      numItems: limit,
    }
  );

  return {
    clips: result.page,
    continueCursor: result.continueCursor,
    isDone: result.isDone,
  };
}

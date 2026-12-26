import type { CollectionSortOption } from '@/convex/lib/sort';

import { fetchQuery } from 'convex/nextjs';
import { cacheLife, cacheTag } from 'next/cache';

import { api } from '@/convex/_generated/api';
import { getCollectionComparator } from '@/convex/lib/sort';
import { loadFullPage } from '@/convex/lib/utils';
import { sortSpeakersByName } from '@/features/speakers/utils';

interface GetCollectionsProps {
  limit?: number;
  sort?: string;
  speakerSlug?: string;
}

/** Cached apart from the sort and filter, so every view of the list shares one entry. */
async function loadCollectionCatalog(limit: number | null) {
  'use cache';
  cacheLife('hours');
  cacheTag('collections');

  return await loadFullPage(
    (paginationOpts) =>
      fetchQuery(api.collections.listCollections, {
        paginationOpts,
      }),
    (collections) => collections,
    {
      cursor: null,
      numItems: limit ?? Number.POSITIVE_INFINITY,
    }
  );
}

export async function loadCollections({
  limit,
  sort,
  speakerSlug,
}: GetCollectionsProps = {}) {
  const result = await loadCollectionCatalog(limit ?? null);
  const allCollections = result.page;

  const filtered = speakerSlug
    ? allCollections.filter((item) =>
        item.speakers.some((s) => s.slug === speakerSlug)
      )
    : allCollections;

  const collections = filtered.toSorted(
    getCollectionComparator(sort as CollectionSortOption)
  );

  const speakersMap = new Map(
    allCollections.flatMap((item) => item.speakers.map((s) => [s.slug, s]))
  );
  const speakers = sortSpeakersByName([...speakersMap.values()]);

  return {
    collections,
    continueCursor: result.continueCursor,
    isDone: result.isDone,
    speakers,
  };
}

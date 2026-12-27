import type { ClipsSearchParams } from './to-clips-query';

import { ClipsContent } from '@/app/clips/_components/clips-content';
import { loadClips } from '@/features/clips/queries/load-clips';

import { toClipsQuery } from './to-clips-query';

interface ClipsResultsProps {
  searchParams: Promise<ClipsSearchParams>;
}

export async function ClipsResults({ searchParams }: ClipsResultsProps) {
  const query = toClipsQuery(await searchParams);
  const result = await loadClips(query);

  return (
    <ClipsContent
      clips={result.clips}
      continueCursor={result.continueCursor}
      hasActiveFilters={Boolean(query.speakerSlugs?.length)}
      hasNextPage={!result.isDone}
      hasPrevPage={!!query.cursor}
    />
  );
}

import { PUBLIC_LISTING_PAGE_SIZE } from '@/constants/ui';
import { parseSlugList } from '@/lib/search-params';

export interface ClipsSearchParams {
  cursor?: string;
  speakers?: string;
}

export function toClipsQuery({ cursor, speakers }: ClipsSearchParams) {
  return {
    cursor,
    limit: PUBLIC_LISTING_PAGE_SIZE,
    speakerSlugs: parseSlugList(speakers),
  };
}

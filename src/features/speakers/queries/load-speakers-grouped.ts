'use server';

import { loadSpeakers } from '@/features/speakers/queries/load-speakers';
import {
  groupSpeakersByFeatured,
  groupSpeakersByLastName,
} from '@/features/speakers/utils';

interface GetSpeakersGroupedProps {
  limit?: number;
  role?: string;
  search?: string;
  sort?: string;
}

export async function loadSpeakersGrouped(args?: GetSpeakersGroupedProps) {
  const { limit, role, search, sort } = args ?? {};
  const { speakers } = await loadSpeakers({
    limit,
    role,
    search,
    sort,
  });

  return sort === 'featured'
    ? groupSpeakersByFeatured(speakers)
    : groupSpeakersByLastName(speakers);
}

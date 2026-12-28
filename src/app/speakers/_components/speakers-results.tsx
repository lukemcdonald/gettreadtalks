import { SpeakersList } from '@/features/speakers/components/speakers-list';
import { loadSpeakers } from '@/features/speakers/queries/load-speakers';
import {
  groupSpeakersByFeatured,
  groupSpeakersByLastName,
} from '@/features/speakers/utils';

export interface SpeakersSearchParams {
  role?: string;
  search?: string;
  sort?: string;
}

interface SpeakersResultsProps {
  searchParams: Promise<SpeakersSearchParams>;
}

export async function SpeakersResults({ searchParams }: SpeakersResultsProps) {
  const { role, search, sort } = await searchParams;
  const { speakers } = await loadSpeakers({ role, search, sort });
  const groups =
    sort === 'featured'
      ? groupSpeakersByFeatured(speakers)
      : groupSpeakersByLastName(speakers);
  const hasActiveFilters = !!(search || role);

  return <SpeakersList groups={groups} hasActiveFilters={hasActiveFilters} />;
}

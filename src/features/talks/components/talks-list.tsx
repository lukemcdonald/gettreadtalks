import type { TalkWithSpeaker } from '@/features/talks/types';

import { GridList } from '@/components/grid-list';

import { TalkCard } from './talk-card';

interface TalksListProps {
  talks: TalkWithSpeaker[];
}

export function TalksList({ talks }: TalksListProps) {
  return (
    <GridList columns={{ md: 2 }}>
      {talks.map((talk) => (
        <TalkCard key={talk._id} speaker={talk.speaker} talk={talk} />
      ))}
    </GridList>
  );
}

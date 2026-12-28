import type { Speaker } from '@/features/speakers/types';
import type { TalkId, TalkWithSpeaker } from '@/features/talks/types';
import type { Topic } from '@/features/topics/types';
import type { ComponentProps } from 'react';

import { FeaturedGrid } from '@/components/featured-grid';
import { buildSpeakerPath, getSpeakerName } from '@/features/speakers/utils';
import { TalkCard } from '@/features/talks/components/talk-card';
import { loadRandomTalksBySpeaker } from '@/features/talks/queries/load-random-talks-by-speaker';
import { loadTalksByTopics } from '@/features/talks/queries/load-talks-by-topics';
import { buildTopicPath } from '@/features/topics/utils';

interface TalkRelatedTalksProps {
  excludeTalkId: TalkId;
  speaker: Speaker | null;
  topics: Topic[];
}

type RelatedTalksProps = Pick<
  ComponentProps<typeof FeaturedGrid>,
  'description' | 'quickLinks' | 'title'
> & {
  talks: TalkWithSpeaker[];
};

function RelatedTalks({ talks, ...delegated }: RelatedTalksProps) {
  if (talks.length === 0) {
    return null;
  }

  return (
    <FeaturedGrid columns={{ md: 2 }} sticky {...delegated}>
      {talks.map((talk) => (
        <TalkCard
          headingLevel={3}
          key={talk._id}
          speaker={talk.speaker}
          talk={talk}
        />
      ))}
    </FeaturedGrid>
  );
}

function getRelatedTopicSection(topics: Topic[]) {
  const [topic] = topics;

  if (topics.length !== 1) {
    return {
      description: 'Enjoy more talks on related topics.',
      title: 'Related Talks',
    };
  }

  return {
    description: `Enjoy more talks on ${topic.title}.`,
    quickLinks: [{ href: buildTopicPath(topic), label: 'View topic' }],
    title: `More on ${topic.title}`,
  };
}

export async function TalkRelatedTalks({
  excludeTalkId,
  speaker,
  topics,
}: TalkRelatedTalksProps) {
  const speakerTalks = speaker
    ? await loadRandomTalksBySpeaker(speaker._id, excludeTalkId)
    : [];
  const topicTalks = await loadTalksByTopics(
    topics.map((topic) => topic._id),
    [excludeTalkId, ...speakerTalks.map((talk) => talk._id)]
  );

  return (
    <>
      {speaker ? (
        <RelatedTalks
          description={`Enjoy more talks by ${getSpeakerName(speaker)}.`}
          quickLinks={[
            { href: buildSpeakerPath(speaker), label: 'View all talks' },
          ]}
          talks={speakerTalks.map((talk) => ({ ...talk, speaker }))}
          title="More Talks"
        />
      ) : null}
      <RelatedTalks talks={topicTalks} {...getRelatedTopicSection(topics)} />
    </>
  );
}

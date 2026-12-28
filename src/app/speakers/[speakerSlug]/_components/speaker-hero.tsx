import type { Speaker } from '@/features/speakers/types';
import type { Talk } from '@/features/talks/types';

import { SpeakerHeroDetails } from '@/app/speakers/[speakerSlug]/_components/speaker-hero-details';
import { SpeakerHeroFeaturedTalk } from '@/app/speakers/[speakerSlug]/_components/speaker-hero-featured-talk';
import { Container, Section } from '@/components/ui';
import { cn } from '@/utils';

interface SpeakerHeroProps {
  featuredTalk?: Talk;
  speaker: Speaker;
}

export function SpeakerHero({ featuredTalk, speaker }: SpeakerHeroProps) {
  return (
    <Section className="relative overflow-hidden" spacing="3xl">
      <Container
        className={cn(
          'relative',
          featuredTalk &&
            'flex flex-col gap-10 lg:flex-row lg:items-center lg:gap-12'
        )}
      >
        <div
          className={
            featuredTalk ? 'lg:flex-1' : 'mx-auto w-full max-w-2xl text-center'
          }
        >
          <SpeakerHeroDetails
            speaker={speaker}
            variant={featuredTalk ? 'inline' : undefined}
          />
        </div>

        {featuredTalk && (
          <div className="lg:flex-1">
            <SpeakerHeroFeaturedTalk speaker={speaker} talk={featuredTalk} />
          </div>
        )}
      </Container>
    </Section>
  );
}

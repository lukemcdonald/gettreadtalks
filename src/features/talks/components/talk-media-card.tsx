import type { Speaker } from '@/features/speakers/types';
import type { Talk } from '@/features/talks/types';
import type { LucideIcon } from 'lucide-react';

import { LinkIcon, MicIcon, PlayIcon } from 'lucide-react';

import { MediaCard, MediaIconFrame } from '@/components/media-card';
import { detectMediaType } from '@/components/media-embed/utils';
import { getSpeakerName } from '@/features/speakers/utils';
import { TalkCardSubtitle } from '@/features/talks/components/talk-card-subtitle';
import { buildTalkPath, formatTalkFormat } from '@/features/talks/utils';

interface TalkMediaCardProps {
  headingLevel?: 2 | 3;
  speaker: Pick<Speaker, 'firstName' | 'lastName' | 'slug'>;
  talk: Pick<Talk, 'format' | 'mediaUrl' | 'scripture' | 'slug' | 'title'>;
}

const MEDIA_ICONS = {
  audio: MicIcon,
  unknown: LinkIcon,
  video: PlayIcon,
  vimeo: PlayIcon,
  youtube: PlayIcon,
} as const satisfies Record<
  ReturnType<typeof detectMediaType>['type'],
  LucideIcon
>;

export function TalkMediaCard({
  headingLevel,
  speaker,
  talk,
}: TalkMediaCardProps) {
  const MediaIcon = MEDIA_ICONS[detectMediaType(talk.mediaUrl).type];

  return (
    <MediaCard
      headingLevel={headingLevel}
      href={buildTalkPath({ speaker, slug: talk.slug })}
      media={
        <MediaIconFrame>
          <MediaIcon className="size-5" />
        </MediaIconFrame>
      }
      subtitle={
        <TalkCardSubtitle
          format={talk.format ? formatTalkFormat(talk.format) : undefined}
          scripture={talk.scripture}
          speakerName={getSpeakerName(speaker)}
        />
      }
      title={talk.title}
    />
  );
}

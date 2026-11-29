import type { Speaker } from '@/features/speakers/types';
import type { Topic } from '@/features/topics/types';

import { AdminEditButton } from '@/components/admin-edit-button';
import { MetadataGroup } from '@/components/metadata-group';
import {
  MetadataSidebar,
  MetadataSidebarActions,
} from '@/components/metadata-sidebar';
import { ShareSpeakerButton } from '@/features/speakers/components/share-speaker-button';
import { SpeakerMinistryLink } from '@/features/speakers/components/speaker-ministry-link';
import { TopicLinks } from '@/features/topics/components/topic-links';
import { FavoriteSpeakerButton } from '@/features/users/components/favorite-speaker-button';

interface SpeakerMetadataSidebarProps {
  hideAbout?: boolean;
  speaker: Speaker;
  topics: Topic[];
}

function SpeakerAboutGroups({ speaker }: { speaker: Speaker }) {
  return (
    <>
      {speaker.description && (
        <MetadataGroup className="sm:basis-full lg:basis-auto" label="About">
          <p className="text-muted-foreground text-sm leading-relaxed">
            {speaker.description}
          </p>
        </MetadataGroup>
      )}

      {(speaker.ministry || speaker.websiteUrl) && (
        <MetadataGroup label="Ministry">
          <SpeakerMinistryLink
            className="text-foreground text-sm"
            speaker={speaker}
          />
        </MetadataGroup>
      )}
    </>
  );
}

export function SpeakerMetadataSidebar({
  hideAbout,
  speaker,
  topics,
}: SpeakerMetadataSidebarProps) {
  return (
    <MetadataSidebar layout="column">
      <MetadataGroup label="Actions">
        <MetadataSidebarActions layout="column">
          <div>
            <ShareSpeakerButton speaker={speaker} />
          </div>
          <div>
            <FavoriteSpeakerButton speaker={speaker} />
          </div>
          <div>
            <AdminEditButton entity="speakers" id={speaker._id} />
          </div>
        </MetadataSidebarActions>
      </MetadataGroup>

      {!hideAbout && <SpeakerAboutGroups speaker={speaker} />}

      {topics.length > 0 && (
        <MetadataGroup label="Topics">
          <TopicLinks topics={topics} />
        </MetadataGroup>
      )}
    </MetadataSidebar>
  );
}

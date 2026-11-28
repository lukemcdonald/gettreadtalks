import type { MetadataSidebarLayout } from '@/components/metadata-sidebar';
import type { Speaker } from '@/features/speakers/types';
import type { Talk } from '@/features/talks/types';
import type { Topic } from '@/features/topics/types';

import { AdminActionsGroup } from '@/components/admin-actions-group';
import { AdminEditButton } from '@/components/admin-edit-button';
import { MetadataGroup } from '@/components/metadata-group';
import {
  MetadataSidebar,
  MetadataSidebarActions,
} from '@/components/metadata-sidebar';
import { ScriptureGroup } from '@/components/scripture-group';
import { FeatureTalkButton } from '@/features/talks/components/feature-talk-button';
import { TalkActions } from '@/features/talks/components/talk-actions';
import { formatTalkFormat } from '@/features/talks/utils';
import { TopicLinks } from '@/features/topics/components/topic-links';

function TalkFormatGroup({ format }: { format: Talk['format'] }) {
  if (!format) {
    return null;
  }

  return (
    <MetadataGroup label="Format">
      <p className="text-sm">{formatTalkFormat(format)}</p>
    </MetadataGroup>
  );
}

interface TalkMetadataSidebarProps {
  /** About already shows the format, so the sidebar skips it. */
  hasAbout?: boolean;
  layout: MetadataSidebarLayout;
  speaker: Speaker | null;
  talk: Talk;
  topics: Topic[];
}

export function TalkMetadataSidebar({
  hasAbout,
  layout,
  speaker,
  talk,
  topics,
}: TalkMetadataSidebarProps) {
  return (
    <MetadataSidebar layout={layout}>
      <MetadataGroup label="Actions">
        <MetadataSidebarActions layout={layout}>
          <TalkActions speaker={speaker} talk={talk} />
        </MetadataSidebarActions>
      </MetadataGroup>

      <ScriptureGroup scripture={talk.scripture} />

      {topics.length > 0 && (
        <MetadataGroup label="Topics">
          <TopicLinks topics={topics} />
        </MetadataGroup>
      )}

      {!hasAbout && <TalkFormatGroup format={talk.format} />}

      <AdminActionsGroup layout={layout}>
        <AdminEditButton entity="talks" id={talk._id} />
        <FeatureTalkButton speaker={speaker} talk={talk} />
      </AdminActionsGroup>
    </MetadataSidebar>
  );
}

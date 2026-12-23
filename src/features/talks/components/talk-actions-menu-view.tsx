'use client';

import type { TalkId, TalkWithSpeakerAndTopics } from '@/features/talks/types';

import { ContentActionsGroup } from '@/components/actions-group';
import { buildTalkEditPath } from '@/features/talks/utils';
import { buildAdminListPath } from '@/lib/entities/paths';

type TalkAction = (talkId: TalkId) => Promise<unknown>;

interface TalkActionsMenuViewProps {
  onDeleteAction: TalkAction;
  onPublishAction: TalkAction;
  onUnpublishAction: TalkAction;
  talk: TalkWithSpeakerAndTopics;
  talkUrl?: string;
}

export function TalkActionsMenuView({
  onDeleteAction,
  onPublishAction,
  onUnpublishAction,
  talk,
  talkUrl,
}: TalkActionsMenuViewProps) {
  const talkId = talk._id;

  return (
    <ContentActionsGroup
      content={talk}
      contentType="talk"
      editUrl={buildTalkEditPath(talkId)}
      listUrl={buildAdminListPath('talks')}
      onDeleteAction={() => onDeleteAction(talkId)}
      onPublishAction={() => onPublishAction(talkId)}
      onUnpublishAction={() => onUnpublishAction(talkId)}
      viewUrl={talkUrl}
    />
  );
}

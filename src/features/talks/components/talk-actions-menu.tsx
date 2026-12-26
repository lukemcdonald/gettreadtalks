'use client';

import type { TalkWithSpeakerAndTopics } from '@/features/talks/types';

import { destroyTalkAction } from '@/features/talks/actions/destroy-talk';
import { publishTalkAction } from '@/features/talks/actions/publish-talk';
import { unpublishTalkAction } from '@/features/talks/actions/unpublish-talk';
import { TalkActionsMenuView } from '@/features/talks/components/talk-actions-menu-view';

export function TalkActionsMenu({
  talk,
  talkUrl,
}: {
  talk: TalkWithSpeakerAndTopics;
  talkUrl?: string;
}) {
  return (
    <TalkActionsMenuView
      onDeleteAction={destroyTalkAction}
      onPublishAction={publishTalkAction}
      onUnpublishAction={unpublishTalkAction}
      talk={talk}
      talkUrl={talkUrl}
    />
  );
}

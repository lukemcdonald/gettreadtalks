'use client';

import type { TalkWithSpeakerAndTopics } from '@/features/talks/types';

import { useRouter } from 'next/navigation';

import { publishTalkAction } from '@/features/talks/actions/publish-talk';
import { unpublishTalkAction } from '@/features/talks/actions/unpublish-talk';
import { TalkActionsMenuView } from '@/features/talks/components/talk-actions-menu-view';
import { useDestroyTalk } from '@/features/talks/hooks/use-destroy-talk';
import { buildTalksPath } from '@/features/talks/utils';

export function TalkActionsMenu({
  talk,
  talkUrl,
}: {
  talk: TalkWithSpeakerAndTopics;
  talkUrl?: string;
}) {
  const router = useRouter();
  const { destroyTalk } = useDestroyTalk({
    onSuccess: () => {
      router.push(buildTalksPath());
    },
  });

  return (
    <TalkActionsMenuView
      onDeleteAction={destroyTalk}
      onPublishAction={publishTalkAction}
      onUnpublishAction={unpublishTalkAction}
      talk={talk}
      talkUrl={talkUrl}
    />
  );
}

'use client';

import type { TalkWithSpeakerAndTopics } from '@/features/talks/types';

import { useRouter } from 'next/navigation';

import { ContentActionsGroup } from '@/components/actions-group';
import { publishTalkAction } from '@/features/talks/actions/publish-talk';
import { unpublishTalkAction } from '@/features/talks/actions/unpublish-talk';
import { useDestroyTalk } from '@/features/talks/hooks/use-destroy-talk';
import { buildTalkEditPath, buildTalksPath } from '@/features/talks/utils';
import { buildAdminListPath } from '@/lib/entities/paths';

interface TalkActionsMenuProps {
  talk: TalkWithSpeakerAndTopics;
  talkUrl?: string;
}

export function TalkActionsMenu({ talk, talkUrl }: TalkActionsMenuProps) {
  const talkId = talk._id;
  const router = useRouter();

  const { destroyTalk } = useDestroyTalk({
    onSuccess: () => {
      router.push(buildTalksPath());
    },
  });

  async function handleDelete() {
    return await destroyTalk(talkId);
  }

  return (
    <ContentActionsGroup
      content={talk}
      contentType="talk"
      editUrl={buildTalkEditPath(talkId)}
      listUrl={buildAdminListPath('talks')}
      onDeleteAction={handleDelete}
      onPublishAction={() => publishTalkAction(talkId)}
      onUnpublishAction={() => unpublishTalkAction(talkId)}
      viewUrl={talkUrl}
    />
  );
}

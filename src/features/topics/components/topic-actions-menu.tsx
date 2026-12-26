'use client';

import type { Topic, TopicId } from '@/features/topics/types';

import { EntityActionsMenu } from '@/components/actions-group';
import { deleteTopicAction } from '@/features/topics/actions/delete-topic';
import { pluralize } from '@/utils';

interface TopicActionsMenuProps {
  talkCount: number;
  topic: Pick<Topic, '_id' | 'slug' | 'title'>;
  viewUrl?: string;
}

export function TopicActionsMenu({
  talkCount,
  topic,
  viewUrl,
}: TopicActionsMenuProps) {
  return (
    <EntityActionsMenu
      blockReason={
        talkCount > 0
          ? `This topic has ${talkCount} ${pluralize(talkCount, 'talk', 'talks')} associated. Remove all talks from this topic before deleting.`
          : undefined
      }
      entity="topic"
      id={topic._id as TopicId}
      name={topic.title}
      onDeleteAction={deleteTopicAction}
      viewUrl={viewUrl}
    />
  );
}

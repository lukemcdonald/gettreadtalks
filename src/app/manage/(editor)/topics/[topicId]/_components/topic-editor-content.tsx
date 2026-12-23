import type { TopicId } from '@/features/topics/types';

import { redirect } from 'next/navigation';

import { updateTopicAction } from '@/features/topics/actions/update-topic';
import { EditTopicForm } from '@/features/topics/components/edit-topic-form';
import { loadTopic } from '@/features/topics/queries/load-topic';
import { ADMIN_LIST_PATHS } from '@/lib/entities/paths';

export async function TopicEditorContent({
  params,
}: {
  params: Promise<{ topicId: TopicId }>;
}) {
  const { topicId } = await params;
  const topic = await loadTopic(topicId);

  if (!topic) {
    redirect(ADMIN_LIST_PATHS.topics);
  }

  return <EditTopicForm topic={topic} updateTopicAction={updateTopicAction} />;
}

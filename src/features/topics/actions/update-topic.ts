'use server';

import 'server-only';
import type { TopicId } from '../types';

import { api } from '@/convex/_generated/api';
import { runAdminFormAction } from '@/lib/forms/run-admin-form-action';
import { fetchAuthMutation } from '@/services/auth/server';

import { topicFormSchema } from '../schemas/topic-form';

export async function updateTopicAction(data: unknown, topicId: TopicId) {
  return await runAdminFormAction({
    data,
    mutate: async (input) => {
      await fetchAuthMutation(api.topics.updateTopic, {
        description: input.description,
        id: topicId,
        title: input.title,
      });

      return { topicId };
    },
    schema: topicFormSchema,
    tags: ['topics'],
  });
}

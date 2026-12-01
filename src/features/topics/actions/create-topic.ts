'use server';

import 'server-only';
import type { TopicId } from '../types';

import { api } from '@/convex/_generated/api';
import { runAdminFormAction } from '@/lib/forms/run-admin-form-action';
import { stripEmptyStrings } from '@/lib/forms/schemas';
import { fetchAuthMutation } from '@/services/auth/server';

import { topicFormSchema } from '../schemas/topic-form';

export async function createTopicAction(data: unknown) {
  return await runAdminFormAction({
    data,
    mutate: async (input): Promise<{ topicId: TopicId }> => ({
      topicId: await fetchAuthMutation(
        api.topics.createTopic,
        stripEmptyStrings(input)
      ),
    }),
    schema: topicFormSchema,
    tags: ['topics'],
  });
}

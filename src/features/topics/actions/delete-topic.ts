'use server';

import 'server-only';
import type { TopicId } from '../types';

import { zid } from 'convex-helpers/server/zod4';

import { api } from '@/convex/_generated/api';
import { runAdminFormAction } from '@/lib/forms/run-admin-form-action';
import { fetchAuthMutation } from '@/services/auth/server';

export async function deleteTopicAction(topicId: TopicId) {
  return await runAdminFormAction({
    data: topicId,
    mutate: async (id) => {
      await fetchAuthMutation(api.topics.destroyTopic, { id });
      return null;
    },
    schema: zid('topics'),
  });
}

'use server';

import 'server-only';
import { api } from '@/convex/_generated/api';
import { runAdminFormAction } from '@/lib/forms/run-admin-form-action';
import { fetchAuthMutation } from '@/services/auth/server';

import { talkFormSchema, toCreateTalkInput } from '../schemas/talk-form';

export async function createTalkAction(data: unknown) {
  return await runAdminFormAction({
    data,
    mutate: async (input) => ({
      talkId: await fetchAuthMutation(
        api.talks.createTalk,
        toCreateTalkInput(input)
      ),
    }),
    schema: talkFormSchema,
    tags: ['talks', 'form-options', 'topics'],
  });
}

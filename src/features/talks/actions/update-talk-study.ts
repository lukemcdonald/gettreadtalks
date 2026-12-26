'use server';

import 'server-only';
import type { TalkId } from '../types';

import { api } from '@/convex/_generated/api';
import { runAdminFormAction } from '@/lib/forms/run-admin-form-action';
import { fetchAuthMutation } from '@/services/auth/server';

import { talkFeatureFormSchema } from '../schemas/talk-study-form';

export async function updateTalkFeatureAction(data: unknown, talkId: TalkId) {
  return await runAdminFormAction({
    data,
    mutate: async (input) => {
      await fetchAuthMutation(api.talkFeatures.updateTalkFeature, {
        ...input,
        kind: 'study',
        talkId,
      });

      return { talkId };
    },
    schema: talkFeatureFormSchema,
  });
}

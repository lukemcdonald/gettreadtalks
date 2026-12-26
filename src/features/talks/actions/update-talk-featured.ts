'use server';

import 'server-only';
import type { TalkId } from '../types';

import { zid } from 'convex-helpers/server/zod4';

import { api } from '@/convex/_generated/api';
import { runAdminFormAction } from '@/lib/forms/run-admin-form-action';
import { fetchAuthMutation } from '@/services/auth/server';

export async function updateTalkFeaturedAction(
  talkId: TalkId,
  featured: boolean
) {
  return await runAdminFormAction({
    data: talkId,
    mutate: async (id) => {
      await fetchAuthMutation(api.talks.updateTalk, { featured, talkId: id });
      return null;
    },
    schema: zid('talks'),
  });
}

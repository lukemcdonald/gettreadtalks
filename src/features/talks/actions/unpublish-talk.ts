'use server';

import type { TalkId } from '../types';

import { zid } from 'convex-helpers/server/zod4';

import { api } from '@/convex/_generated/api';
import { runAdminFormAction } from '@/lib/forms/run-admin-form-action';
import { fetchAuthMutation } from '@/services/auth/server';

export async function unpublishTalkAction(talkId: TalkId) {
  return await runAdminFormAction({
    data: talkId,
    mutate: (id) => fetchAuthMutation(api.talks.unpublishTalk, { talkId: id }),
    schema: zid('talks'),
  });
}

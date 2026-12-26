'use server';

import 'server-only';
import type { SpeakerId } from '../types';

import { zid } from 'convex-helpers/server/zod4';

import { api } from '@/convex/_generated/api';
import { runAdminFormAction } from '@/lib/forms/run-admin-form-action';
import { fetchAuthMutation } from '@/services/auth/server';

export async function deleteSpeakerAction(speakerId: SpeakerId) {
  return await runAdminFormAction({
    data: speakerId,
    mutate: async (id) => {
      await fetchAuthMutation(api.speakers.destroySpeaker, { speakerId: id });
      return null;
    },
    schema: zid('speakers'),
  });
}

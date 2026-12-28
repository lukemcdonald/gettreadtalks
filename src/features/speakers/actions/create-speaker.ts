'use server';

import { api } from '@/convex/_generated/api';
import { runAdminFormAction } from '@/lib/forms/run-admin-form-action';
import { stripEmptyStrings } from '@/lib/forms/schemas';
import { fetchAuthMutation } from '@/services/auth/server';

import { createSpeakerSchema } from '../schemas/speaker-form';

export async function createSpeakerAction(data: unknown) {
  return await runAdminFormAction({
    data,
    mutate: async (input) => ({
      speakerId: await fetchAuthMutation(
        api.speakers.createSpeaker,
        stripEmptyStrings(input)
      ),
    }),
    schema: createSpeakerSchema,
  });
}

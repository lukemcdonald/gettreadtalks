'use server';

import 'server-only';
import type { SpeakerId } from '../types';

import { api } from '@/convex/_generated/api';
import { runAdminFormAction } from '@/lib/forms/run-admin-form-action';
import { blanksToNull, stripEmptyStrings } from '@/lib/forms/schemas';
import { fetchAuthMutation } from '@/services/auth/server';

import { updateSpeakerSchema } from '../schemas/speaker-form';

export async function updateSpeakerAction(data: unknown, speakerId: SpeakerId) {
  return await runAdminFormAction({
    data,
    mutate: async (input) => {
      await fetchAuthMutation(api.speakers.updateSpeaker, {
        ...stripEmptyStrings(input),
        ...blanksToNull(input, [
          'description',
          'ministry',
          'role',
          'websiteUrl',
        ]),
        speakerId,
      });

      return { speakerId };
    },
    schema: updateSpeakerSchema,
  });
}

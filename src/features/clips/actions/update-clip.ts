'use server';

import 'server-only';
import type { ClipId } from '../types';

import { api } from '@/convex/_generated/api';
import { runAdminFormAction } from '@/lib/forms/run-admin-form-action';
import { blanksToNull, stripEmptyStrings } from '@/lib/forms/schemas';
import { fetchAuthMutation } from '@/services/auth/server';

import { clipFormSchema } from '../schemas/clip-form';

export async function updateClipAction(data: unknown, clipId: ClipId) {
  return await runAdminFormAction({
    data,
    mutate: async (input) => {
      await fetchAuthMutation(api.clips.updateClip, {
        ...stripEmptyStrings(input),
        ...blanksToNull(input, ['description', 'speakerId', 'talkId']),
        clipId,
        // Sent even when empty so clearing a draft's title saves.
        title: input.title,
      });

      return { clipId };
    },
    schema: clipFormSchema,
  });
}

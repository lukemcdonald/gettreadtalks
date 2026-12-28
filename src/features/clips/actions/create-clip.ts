'use server';

import { api } from '@/convex/_generated/api';
import { runAdminFormAction } from '@/lib/forms/run-admin-form-action';
import { stripEmptyStrings } from '@/lib/forms/schemas';
import { fetchAuthMutation } from '@/services/auth/server';

import { clipFormSchema } from '../schemas/clip-form';

export async function createClipAction(data: unknown) {
  return await runAdminFormAction({
    data,
    mutate: async (input) => ({
      clipId: await fetchAuthMutation(
        api.clips.createClip,
        stripEmptyStrings(input)
      ),
    }),
    schema: clipFormSchema,
  });
}

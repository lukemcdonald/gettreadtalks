'use server';

import 'server-only';
import type { TalkId } from '../types';
import type { ActionResult } from '@/lib/forms/types';

import { api } from '@/convex/_generated/api';
import { refreshContent } from '@/lib/forms/run-admin-form-action';
import { toConvexFormErrors } from '@/lib/forms/validation';
import { fetchAuthMutation, requireAdminUser } from '@/services/auth/server';

export async function updateTalkFeaturedAction(
  talkId: TalkId,
  featured: boolean
): Promise<ActionResult<null>> {
  await requireAdminUser();

  try {
    await fetchAuthMutation(api.talks.updateTalk, {
      featured,
      talkId,
    });

    refreshContent();

    return {
      data: null,
      success: true,
    };
  } catch (error) {
    return {
      errors: toConvexFormErrors(error),
      success: false,
    };
  }
}

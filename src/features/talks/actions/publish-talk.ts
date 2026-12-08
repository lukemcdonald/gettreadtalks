'use server';

import 'server-only';
import type { TalkId } from '../types';
import type { ActionResult } from '@/lib/forms/types';

import { updateTag } from 'next/cache';

import { api } from '@/convex/_generated/api';
import { toConvexFormErrors } from '@/lib/forms/validation';
import { fetchAuthMutation, requireAdminUser } from '@/services/auth/server';

/** Publishes the talk and its study draft together. */
export async function publishTalkAction(
  talkId: TalkId
): Promise<ActionResult<null>> {
  await requireAdminUser();

  try {
    await fetchAuthMutation(api.talks.publishTalk, { talkId });

    // Publishing changes which speakers, topics, collections and clips show publicly.
    updateTag('clips');
    updateTag('collections');
    updateTag('speakers');
    updateTag('talks');
    updateTag('topics');

    return { data: null, success: true };
  } catch (error) {
    return { errors: toConvexFormErrors(error), success: false };
  }
}

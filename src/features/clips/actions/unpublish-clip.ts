'use server';

import 'server-only';
import type { ClipId } from '../types';

import { zid } from 'convex-helpers/server/zod4';

import { api } from '@/convex/_generated/api';
import {
  PUBLIC_CONTENT_TAGS,
  runAdminFormAction,
} from '@/lib/forms/run-admin-form-action';
import { fetchAuthMutation } from '@/services/auth/server';

export async function unpublishClipAction(clipId: ClipId) {
  return await runAdminFormAction({
    data: clipId,
    mutate: async (id) => {
      await fetchAuthMutation(api.clips.unpublishClip, { clipId: id });
      return null;
    },
    schema: zid('clips'),
    tags: PUBLIC_CONTENT_TAGS,
  });
}

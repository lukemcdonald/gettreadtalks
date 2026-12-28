'use server';

import 'server-only';
import type { ClipId } from '../types';

import { zid } from 'convex-helpers/server/zod4';

import { api } from '@/convex/_generated/api';
import { runAdminFormAction } from '@/lib/forms/run-admin-form-action';
import { fetchAuthMutation } from '@/services/auth/server';

export async function unpublishClipAction(clipId: ClipId) {
  return await runAdminFormAction({
    data: clipId,
    mutate: (id) => fetchAuthMutation(api.clips.unpublishClip, { clipId: id }),
    schema: zid('clips'),
  });
}

'use server';

import 'server-only';
import type { CollectionId } from '../types';

import { zid } from 'convex-helpers/server/zod4';

import { api } from '@/convex/_generated/api';
import { runAdminFormAction } from '@/lib/forms/run-admin-form-action';
import { fetchAuthMutation } from '@/services/auth/server';

export async function deleteCollectionAction(collectionId: CollectionId) {
  return await runAdminFormAction({
    data: collectionId,
    mutate: async (id) => {
      await fetchAuthMutation(api.collections.destroyCollection, {
        collectionId: id,
      });
      return null;
    },
    schema: zid('collections'),
  });
}

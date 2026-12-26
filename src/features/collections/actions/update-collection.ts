'use server';

import 'server-only';
import type { CollectionId } from '../types';

import { api } from '@/convex/_generated/api';
import { runAdminFormAction } from '@/lib/forms/run-admin-form-action';
import { blanksToNull, stripEmptyStrings } from '@/lib/forms/schemas';
import { fetchAuthMutation } from '@/services/auth/server';

import { collectionFormSchema } from '../schemas/collection-form';

export async function updateCollectionAction(
  data: unknown,
  collectionId: CollectionId
) {
  return await runAdminFormAction({
    data,
    mutate: async (input) => {
      await fetchAuthMutation(api.collections.updateCollection, {
        ...stripEmptyStrings(input),
        ...blanksToNull(input, ['description', 'url']),
        collectionId,
      });

      return { collectionId };
    },
    schema: collectionFormSchema,
  });
}

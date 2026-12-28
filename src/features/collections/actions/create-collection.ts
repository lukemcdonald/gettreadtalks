'use server';

import { api } from '@/convex/_generated/api';
import { runAdminFormAction } from '@/lib/forms/run-admin-form-action';
import { stripEmptyStrings } from '@/lib/forms/schemas';
import { fetchAuthMutation } from '@/services/auth/server';

import { collectionFormSchema } from '../schemas/collection-form';

export async function createCollectionAction(data: unknown) {
  return await runAdminFormAction({
    data,
    mutate: async (input) => ({
      collectionId: await fetchAuthMutation(
        api.collections.createCollection,
        stripEmptyStrings(input)
      ),
    }),
    schema: collectionFormSchema,
  });
}

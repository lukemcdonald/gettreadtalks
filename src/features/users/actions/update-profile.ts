'use server';

import { api } from '@/convex/_generated/api';
import { fetchAuthMutation } from '@/services/auth/server';

export async function updateProfile({ name }: { name: string }) {
  await fetchAuthMutation(api.users.updateUserProfile, { name });
}

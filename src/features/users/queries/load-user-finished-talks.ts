'use cache: private';

import { cacheLife, cacheTag } from 'next/cache';

import { api } from '@/convex/_generated/api';
import { fetchAuthQuery } from '@/services/auth/server';

export async function loadUserFinishedTalks() {
  cacheLife('hours');
  cacheTag('user-finished-talks');

  return await fetchAuthQuery(api.users.listUserFinishedTalks, {});
}

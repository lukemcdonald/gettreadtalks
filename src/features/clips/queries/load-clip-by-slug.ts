'use cache: private';

import { cacheLife, cacheTag } from 'next/cache';

import { api } from '@/convex/_generated/api';
import { fetchAuthQuery } from '@/services/auth/server';

export async function loadClipBySlug(slug: string) {
  cacheLife('hours');
  cacheTag('clips');

  return await fetchAuthQuery(api.clips.getClipBySlug, { slug });
}

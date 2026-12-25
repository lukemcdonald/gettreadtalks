'use cache';

import { fetchQuery } from 'convex/nextjs';
import { cacheLife, cacheTag } from 'next/cache';

import { api } from '@/convex/_generated/api';

export async function loadFeaturedAffiliateLinks() {
  cacheLife('hours');
  cacheTag('affiliateLinks');

  return await fetchQuery(api.affiliateLinks.listFeaturedAffiliateLinks, {});
}

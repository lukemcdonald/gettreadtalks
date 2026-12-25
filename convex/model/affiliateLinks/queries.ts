import { query } from '../../_generated/server';
import { docs } from '../../lib/validators/schema';

const FEATURED_AFFILIATE_LINK_LIMIT = 20;

export const listFeaturedAffiliateLinks = query({
  args: {},
  handler: async (ctx) =>
    await ctx.db
      .query('affiliateLinks')
      .withIndex('by_featured', (q) => q.eq('featured', true))
      .take(FEATURED_AFFILIATE_LINK_LIMIT),
  returns: docs('affiliateLinks'),
});

import type { Doc } from '../../_generated/dataModel';
import type { MutationCtx } from '../../_generated/server';
import type { WithoutSystemFields } from 'convex/server';

export async function insertAffiliateLink(
  ctx: MutationCtx,
  overrides: Partial<WithoutSystemFields<Doc<'affiliateLinks'>>> = {}
) {
  return await ctx.db.insert('affiliateLinks', {
    slug: 'a-book',
    title: 'A Book',
    type: 'book',
    url: 'https://example.test/a-book',
    ...overrides,
  });
}

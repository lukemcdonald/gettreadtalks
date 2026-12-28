import type { Doc } from '../../_generated/dataModel';
import type { MutationCtx } from '../../_generated/server';
import type { WithoutSystemFields } from 'convex/server';

export async function insertCollection(
  ctx: MutationCtx,
  overrides: Partial<WithoutSystemFields<Doc<'collections'>>> = {}
) {
  return await ctx.db.insert('collections', {
    slug: 'a-collection',
    title: 'A collection',
    ...overrides,
  });
}

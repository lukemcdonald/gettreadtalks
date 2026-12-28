import type { Doc } from '../../_generated/dataModel';
import type { MutationCtx } from '../../_generated/server';
import type { WithoutSystemFields } from 'convex/server';

export async function insertSpeaker(
  ctx: MutationCtx,
  overrides: Partial<WithoutSystemFields<Doc<'speakers'>>> = {}
) {
  return await ctx.db.insert('speakers', {
    firstName: 'John',
    lastName: 'Bunyan',
    slug: 'john-bunyan',
    ...overrides,
  });
}

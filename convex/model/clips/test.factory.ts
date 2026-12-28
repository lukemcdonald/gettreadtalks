import type { Doc } from '../../_generated/dataModel';
import type { MutationCtx } from '../../_generated/server';
import type { WithoutSystemFields } from 'convex/server';

export async function insertClip(
  ctx: MutationCtx,
  overrides: Partial<WithoutSystemFields<Doc<'clips'>>> = {}
) {
  return await ctx.db.insert('clips', {
    mediaUrl: 'https://www.youtube.com/watch?v=0SVTl4Xa5fY',
    slug: 'a-clip',
    status: 'published',
    title: 'A clip',
    ...overrides,
  });
}

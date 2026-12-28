import type { Doc, Id } from '../../_generated/dataModel';
import type { MutationCtx } from '../../_generated/server';
import type { WithoutSystemFields } from 'convex/server';

export async function insertTopic(
  ctx: MutationCtx,
  overrides: Partial<WithoutSystemFields<Doc<'topics'>>> = {}
) {
  return await ctx.db.insert('topics', {
    slug: 'grace',
    title: 'Grace',
    ...overrides,
  });
}

export async function insertTalkOnTopic(
  ctx: MutationCtx,
  args: {
    talkId: Id<'talks'>;
    topicId: Id<'topics'>;
  }
) {
  return await ctx.db.insert('talksOnTopics', {
    talkId: args.talkId,
    topicId: args.topicId,
  });
}

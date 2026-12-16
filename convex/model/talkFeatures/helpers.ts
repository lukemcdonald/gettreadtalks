import type { Id } from '../../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../../_generated/server';
import type { talkFeatureKind } from './validators';
import type { Infer } from 'convex/values';

/** An admin has saved the study, so generation never overwrites it. */
export function hasReviewedTalkFeature(
  feature: { manuallyEditedAt?: number } | null
) {
  return feature?.manuallyEditedAt !== undefined;
}

export async function loadTalkFeature(
  ctx: MutationCtx | QueryCtx,
  args: {
    kind: Infer<typeof talkFeatureKind>;
    talkId: Id<'talks'>;
  }
) {
  return await ctx.db
    .query('talkFeatures')
    .withIndex('by_talkId_and_kind', (q) =>
      q.eq('talkId', args.talkId).eq('kind', args.kind)
    )
    .unique();
}

export function toTalkFeatureProgress(feature: { body: string } | null) {
  if (!feature) {
    return null;
  }

  return { hasBody: feature.body.trim() !== '' };
}

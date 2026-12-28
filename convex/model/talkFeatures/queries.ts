import { v } from 'convex/values';

import { query } from '../../_generated/server';
import { doc } from '../../lib/validators/schema';
import { requireAdmin } from '../auth/helpers';
import { loadTalkFeature, toTalkFeatureProgress } from './helpers';
import { talkFeatureKind } from './validators';

export const getTalkFeature = query({
  args: {
    kind: talkFeatureKind,
    talkId: v.id('talks'),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return await loadTalkFeature(ctx, args);
  },
  returns: doc('talkFeatures').nullable(),
});

/** Omits the study body. */
export const getTalkFeatureProgress = query({
  args: {
    kind: talkFeatureKind,
    talkId: v.id('talks'),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    return toTalkFeatureProgress(await loadTalkFeature(ctx, args));
  },
  returns: v.union(v.null(), v.object({ hasBody: v.boolean() })),
});

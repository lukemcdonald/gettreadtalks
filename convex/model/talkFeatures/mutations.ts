import type { Id } from '../../_generated/dataModel';

import { v } from 'convex/values';

import { internalMutation, mutation } from '../../_generated/server';
import { throwConvexError } from '../../lib/errors';
import { getOrThrow } from '../../lib/utils';
import { requireAdmin } from '../auth/helpers';
import { clearTalkDraftStep, isStaleGenerationRun } from '../talks/autoDraft';
import { hasReviewedTalkFeature, loadTalkFeature } from './helpers';
import { talkFeatureKind } from './validators';

export const saveTalkFeatureDraft = internalMutation({
  args: {
    body: v.string(),
    generationRunId: v.optional(v.string()),
    kind: talkFeatureKind,
    talkId: v.id('talks'),
  },
  handler: async (ctx, args) => {
    const talk = await getOrThrow(ctx, {
      id: args.talkId,
      table: 'talks',
    });

    if (isStaleGenerationRun(talk, args.generationRunId)) {
      return null;
    }

    const existing = await loadTalkFeature(ctx, {
      kind: args.kind,
      talkId: args.talkId,
    });

    if (hasReviewedTalkFeature(existing)) {
      throwConvexError(409, 'Study already reviewed');
    }

    const now = Date.now();
    const fields = {
      body: args.body,
      generatedAt: now,
      kind: args.kind,
      talkId: args.talkId,
      updatedAt: now,
    };

    let featureId: Id<'talkFeatures'>;

    if (existing) {
      await ctx.db.replace(existing._id, fields);
      featureId = existing._id;
    } else {
      featureId = await ctx.db.insert('talkFeatures', fields);
    }

    await clearTalkDraftStep(ctx, {
      step: 'study',
      talkId: args.talkId,
    });

    return featureId;
  },
  returns: v.union(v.id('talkFeatures'), v.null()),
});

export const updateTalkFeature = mutation({
  args: {
    body: v.string(),
    kind: talkFeatureKind,
    talkId: v.id('talks'),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await getOrThrow(ctx, {
      id: args.talkId,
      table: 'talks',
    });

    const existing = await loadTalkFeature(ctx, {
      kind: args.kind,
      talkId: args.talkId,
    });
    const now = Date.now();
    let featureId: Id<'talkFeatures'>;

    if (existing) {
      await ctx.db.patch(existing._id, {
        body: args.body,
        manuallyEditedAt: now,
        status: undefined,
        updatedAt: now,
      });
      featureId = existing._id;
    } else {
      featureId = await ctx.db.insert('talkFeatures', {
        body: args.body,
        generatedAt: now,
        kind: args.kind,
        manuallyEditedAt: now,
        talkId: args.talkId,
        updatedAt: now,
      });
    }

    await clearTalkDraftStep(ctx, {
      step: 'study',
      talkId: args.talkId,
    });

    return featureId;
  },
  returns: v.id('talkFeatures'),
});

import { defineTable } from 'convex/server';
import { v } from 'convex/values';

import { talkFeatureKind, talkFeatureStatus } from './validators';

export const talkFeatureFields = {
  body: v.string(),
  generatedAt: v.number(),
  kind: talkFeatureKind,
  manuallyEditedAt: v.optional(v.number()),
  /** No longer read or written; the study shows whenever its talk is published. Drop once old rows are cleaned up. */
  status: v.optional(talkFeatureStatus),
  talkId: v.id('talks'),
  updatedAt: v.number(),
};

export const talkFeatureTables = {
  talkFeatures: defineTable(talkFeatureFields)
    .index('by_kind_and_status', ['kind', 'status'])
    .index('by_talkId_and_kind', ['talkId', 'kind']),
};

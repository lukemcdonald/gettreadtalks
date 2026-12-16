import { defineTable } from 'convex/server';
import { v } from 'convex/values';

import { talkFeatureKind, talkFeatureStatus } from './validators';

export const talkFeatureFields = {
  body: v.string(),
  generatedAt: v.number(),
  kind: talkFeatureKind,
  manuallyEditedAt: v.optional(v.number()),
  /** Legacy only: a `draft` row stays hidden until saved by hand, which clears it. Drop once no rows carry it. */
  status: v.optional(talkFeatureStatus),
  talkId: v.id('talks'),
  updatedAt: v.number(),
};

export const talkFeatureTables = {
  talkFeatures: defineTable(talkFeatureFields)
    .index('by_kind_and_status', ['kind', 'status'])
    .index('by_talkId_and_kind', ['talkId', 'kind']),
};

import { v } from 'convex/values';

export const statusType = v.union(v.literal('draft'), v.literal('published'));

export const statusFilterType = v.union(statusType, v.literal('all'));

/** Draft or published, derived from whether related content is published. */
export const publishState = v.union(v.literal('draft'), v.literal('published'));

/** Admin filter for entities whose status is derived from published content. */
export const publishStateFilter = v.union(publishState, v.literal('all'));

export const timestampFields = {
  deletedAt: v.optional(v.number()),
  updatedAt: v.optional(v.number()),
};

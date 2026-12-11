import { v } from 'convex/values';

/**
 * Talk and clip status. Nothing writes the backlog, approved or archived
 * literals; they stay only until the status migration has run on production.
 */
export const statusType = v.union(
  v.literal('draft'),
  v.literal('published'),
  v.literal('approved'),
  v.literal('archived'),
  v.literal('backlog')
);

/**
 * Status filter type for admin queries.
 * Extends statusType with 'all' option for showing all statuses.
 */
export const statusFilterType = v.union(statusType, v.literal('all'));

/** Draft or published, derived from whether related content is published. */
export const publishState = v.union(v.literal('draft'), v.literal('published'));

/** Admin filter for entities whose status is derived from published content. */
export const publishStateFilter = v.union(publishState, v.literal('all'));

export const timestampFields = {
  // Note: Convex provides a `_creationTime` field automatically
  deletedAt: v.optional(v.number()),
  updatedAt: v.optional(v.number()),
};

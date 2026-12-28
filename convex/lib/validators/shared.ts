import { v } from 'convex/values';

export const statusType = v.union(v.literal('draft'), v.literal('published'));

export const statusFilterType = v.union(statusType, v.literal('all'));

export const timestampFields = {
  deletedAt: v.optional(v.number()),
  updatedAt: v.optional(v.number()),
};

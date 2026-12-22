import { defineTable } from 'convex/server';
import { v } from 'convex/values';

import { userRole } from './validators';

export const userTables = {
  users: defineTable({
    image: v.optional(v.string()),
    name: v.optional(v.string()),
    role: userRole,
    welcomedAt: v.optional(v.number()),
  }),
};

import { defineTable } from 'convex/server';
import { v } from 'convex/values';

import { timestampFields } from '../../lib/validators/shared';

export const topicFields = {
  ...timestampFields,
  description: v.optional(v.string()),
  slug: v.string(),
  title: v.string(),
};

export const topicTables = {
  topics: defineTable(topicFields)
    .index('by_slug', ['slug'])
    .index('by_title', ['title'])
    .searchIndex('search_title', {
      searchField: 'title',
    }),
};

import { defineTable } from 'convex/server';
import { v } from 'convex/values';

import { timestampFields } from '../../lib/validators/shared';

export const collectionFields = {
  ...timestampFields,
  description: v.optional(v.string()),
  slug: v.string(),
  title: v.string(),
  url: v.optional(v.string()),
};

export const collectionTables = {
  collections: defineTable(collectionFields)
    .index('by_slug', ['slug'])
    .searchIndex('search_title', {
      searchField: 'title',
    }),
};

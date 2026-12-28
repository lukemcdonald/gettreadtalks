import { literals } from 'convex-helpers/validators';
import { defineTable } from 'convex/server';
import { v } from 'convex/values';

import { timestampFields } from '../../lib/validators/shared';

export const affiliateLinkFields = {
  ...timestampFields,
  affiliate: v.optional(v.string()),
  description: v.optional(v.string()),
  featured: v.optional(v.boolean()),
  imageUrl: v.optional(v.string()),
  slug: v.string(),
  title: v.string(),
  type: literals('app', 'book', 'movie', 'music', 'podcast'),
  url: v.string(),
};

export const affiliateLinkTables = {
  affiliateLinks: defineTable(affiliateLinkFields)
    .index('by_affiliate', ['affiliate'])
    .index('by_featured', ['featured'])
    .index('by_slug', ['slug'])
    .index('by_type', ['type']),
};

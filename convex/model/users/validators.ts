import { v } from 'convex/values';

export const userRole = v.union(v.literal('admin'), v.literal('user'));

export const mcpTalk = v.object({
  speakerName: v.nullable(v.string()),
  speakerSlug: v.nullable(v.string()),
  talkSlug: v.string(),
  title: v.string(),
  url: v.string(),
});

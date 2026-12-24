import { v } from 'convex/values';

import { statusType } from '../../../lib/validators';

export const mcpSpeakerMatches = v.object({
  speakers: v.array(v.object({ name: v.string(), slug: v.string() })),
});

export const mcpTopicList = v.object({
  topics: v.array(v.object({ slug: v.string(), title: v.string() })),
});

export const mcpTalkDraft = v.object({
  /** False when a talk for this video already existed and was left alone. */
  created: v.boolean(),
  talk: v.object({
    editUrl: v.string(),
    speakerName: v.nullable(v.string()),
    status: statusType,
    title: v.string(),
  }),
});

import { v } from 'convex/values';

import { talkFormat } from '../../talks/validators';

export const mcpTalk = v.object({
  speakerName: v.nullable(v.string()),
  speakerSlug: v.nullable(v.string()),
  talkSlug: v.string(),
  title: v.string(),
  url: v.string(),
});

export const mcpFavorites = v.object({
  clips: v.array(
    v.object({ slug: v.string(), title: v.string(), url: v.string() })
  ),
  speakers: v.array(
    v.object({ name: v.string(), slug: v.string(), url: v.string() })
  ),
  talks: v.array(mcpTalk),
});

export const mcpFinishedTalks = v.object({ talks: v.array(mcpTalk) });

export const mcpTalkDraftArgs = {
  format: v.optional(talkFormat),
  mediaUrl: v.string(),
  scripture: v.optional(v.string()),
  speaker: v.optional(v.string()),
  title: v.optional(v.string()),
  topics: v.optional(v.array(v.string())),
};

export const mcpTalkDraft = v.object({
  possibleRepeatEditUrl: v.nullable(v.string()),
  talk: v.object({
    editUrl: v.string(),
    format: v.nullable(talkFormat),
    mediaUrl: v.string(),
    scripture: v.nullable(v.string()),
    speakerName: v.nullable(v.string()),
    status: v.literal('draft'),
    title: v.nullable(v.string()),
    topics: v.array(v.string()),
  }),
});

export const mcpTalkFavorited = v.object({
  favorited: v.boolean(),
  talk: mcpTalk,
});

export const mcpTalkFinished = v.object({
  finished: v.boolean(),
  talk: mcpTalk,
});

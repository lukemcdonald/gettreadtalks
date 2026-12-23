import { v } from 'convex/values';

export const userRole = v.union(v.literal('admin'), v.literal('user'));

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

export const mcpTalkFavorited = v.object({
  favorited: v.boolean(),
  talk: mcpTalk,
});

export const mcpTalkFinished = v.object({
  finished: v.boolean(),
  talk: mcpTalk,
});

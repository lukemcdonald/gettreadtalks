import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

import { affiliateLinkTables } from './model/affiliateLinks/schema';
import { clipTables } from './model/clips/schema';
import { collectionTables } from './model/collections/schema';
import { speakerTables } from './model/speakers/schema';
import { talkFeatureTables } from './model/talkFeatures/schema';
import { talkTables } from './model/talks/schema';
import { topicTables } from './model/topics/schema';
import { userTables } from './model/users/schema';

export default defineSchema({
  ...affiliateLinkTables,
  ...clipTables,
  ...collectionTables,
  ...speakerTables,
  ...talkFeatureTables,
  ...talkTables,
  ...topicTables,
  ...userTables,

  // Codes the preview seed emails to itself. Empty outside previews.
  previewSeedCodes: defineTable({
    code: v.string(),
    email: v.string(),
  }).index('by_email', ['email']),

  // Join tables
  talksOnTopics: defineTable({
    talkId: v.id('talks'),
    topicId: v.id('topics'),
  })
    .index('by_talkId', ['talkId'])
    .index('by_talkId_and_topicId', ['talkId', 'topicId'])
    .index('by_topicId', ['topicId']),

  userFavoriteClips: defineTable({
    clipId: v.id('clips'),
    // Legacy Better Auth ids until each deployment remaps its users.
    userId: v.union(v.id('users'), v.string()),
  })
    .index('by_clipId', ['clipId'])
    .index('by_userId_and_clipId', ['userId', 'clipId']),

  userFavoriteSpeakers: defineTable({
    speakerId: v.id('speakers'),
    userId: v.union(v.id('users'), v.string()),
  })
    .index('by_speakerId', ['speakerId'])
    .index('by_userId_and_speakerId', ['userId', 'speakerId']),

  userFavoriteTalks: defineTable({
    talkId: v.id('talks'),
    userId: v.union(v.id('users'), v.string()),
  })
    .index('by_talkId', ['talkId'])
    .index('by_userId_and_talkId', ['userId', 'talkId']),

  userFinishedTalks: defineTable({
    talkId: v.id('talks'),
    userId: v.union(v.id('users'), v.string()),
  })
    .index('by_talkId', ['talkId'])
    .index('by_userId', ['userId'])
    .index('by_userId_and_talkId', ['userId', 'talkId']),
});

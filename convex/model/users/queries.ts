import { v } from 'convex/values';

import { components } from '../../_generated/api';
import { query } from '../../_generated/server';
import { loadCurrentUser } from '../auth/helpers';
import {
  listUserFavoriteClips,
  listUserFavoriteSpeakers,
  listUserFavoriteTalks,
  listUserFinishedTalks as listFinishedTalksForUser,
  userClipQuery,
  userTalkQuery,
} from './helpers';
import { userRole } from './validators';

const speakerSummaryValidator = v.object({
  firstName: v.string(),
  lastName: v.string(),
  slug: v.string(),
});

export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const user = await loadCurrentUser(ctx);

    if (!user) {
      return null;
    }

    const email = await ctx.runQuery(
      components.authEmail.verifiedEmails.getPrimaryEmail,
      { userId: user._id }
    );

    return {
      _id: user._id,
      email: email ?? '',
      image: user.image,
      name: user.name ?? '',
      role: user.role,
    };
  },
  returns: v.nullable(
    v.object({
      _id: v.id('users'),
      email: v.string(),
      image: v.optional(v.string()),
      name: v.string(),
      role: userRole,
    })
  ),
});

export const isClipFavorited = query({
  args: {
    clipId: v.id('clips'),
  },
  handler: async (ctx, args) => {
    const user = await loadCurrentUser(ctx);

    if (!user) {
      return false;
    }

    const favorite = await userClipQuery(ctx, {
      clipId: args.clipId,
      userId: user._id,
    }).first();

    return favorite !== null;
  },
  returns: v.boolean(),
});

export const isSpeakerFavorited = query({
  args: {
    speakerId: v.id('speakers'),
  },
  handler: async (ctx, args) => {
    const user = await loadCurrentUser(ctx);

    if (!user) {
      return false;
    }

    const favorite = await ctx.db
      .query('userFavoriteSpeakers')
      .withIndex('by_userId_and_speakerId', (q) =>
        q.eq('userId', user._id).eq('speakerId', args.speakerId)
      )
      .first();

    return favorite !== null;
  },
  returns: v.boolean(),
});

export const isTalkFavorited = query({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (ctx, args) => {
    const user = await loadCurrentUser(ctx);

    if (!user) {
      return false;
    }

    const favorite = await userTalkQuery(ctx, {
      table: 'userFavoriteTalks',
      talkId: args.talkId,
      userId: user._id,
    }).first();

    return favorite !== null;
  },
  returns: v.boolean(),
});

export const isTalkFinished = query({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (ctx, args) => {
    const user = await loadCurrentUser(ctx);

    if (!user) {
      return false;
    }

    const finished = await userTalkQuery(ctx, {
      table: 'userFinishedTalks',
      talkId: args.talkId,
      userId: user._id,
    }).first();

    return finished !== null;
  },
  returns: v.boolean(),
});

export const listUserFavorites = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await loadCurrentUser(ctx);

    if (!user) {
      return {
        clips: [],
        speakers: [],
        talks: [],
      };
    }

    const userId = user._id;
    const limit = args.limit ?? 100;

    const [clips, speakers, talks] = await Promise.all([
      listUserFavoriteClips(ctx, {
        limit,
        userId,
      }),
      listUserFavoriteSpeakers(ctx, {
        limit,
        userId,
      }),
      listUserFavoriteTalks(ctx, {
        limit,
        userId,
      }),
    ]);

    return {
      clips,
      speakers,
      talks,
    };
  },
  returns: v.object({
    clips: v.array(
      v.object({
        _id: v.id('clips'),
        favoriteId: v.id('userFavoriteClips'),
        slug: v.string(),
        title: v.string(),
      })
    ),
    speakers: v.array(
      speakerSummaryValidator.extend({
        _id: v.id('speakers'),
        favoriteId: v.id('userFavoriteSpeakers'),
      })
    ),
    talks: v.array(
      v.object({
        _id: v.id('talks'),
        favoriteId: v.id('userFavoriteTalks'),
        scripture: v.optional(v.string()),
        slug: v.string(),
        speaker: v.nullable(speakerSummaryValidator),
        title: v.string(),
      })
    ),
  }),
});

export const listUserFinishedTalks = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await loadCurrentUser(ctx);

    if (!user) {
      return [];
    }

    const limit = args.limit ?? 100;

    return await listFinishedTalksForUser(ctx, {
      limit,
      userId: user._id,
    });
  },
  returns: v.array(
    v.object({
      _id: v.id('talks'),
      finishedId: v.id('userFinishedTalks'),
      slug: v.string(),
      speaker: v.nullable(speakerSummaryValidator),
      title: v.string(),
    })
  ),
});

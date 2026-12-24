import type { Id } from '../../_generated/dataModel';
import type { ActionCtx, MutationCtx } from '../../_generated/server';

import { paginationOptsValidator } from 'convex/server';
import { v } from 'convex/values';

import { internal } from '../../_generated/api';
import {
  internalAction,
  internalMutation,
  internalQuery,
} from '../../_generated/server';
import { statusType } from '../../lib/validators';
import { hasTalkTranscriptSource } from '../../lib/videoUrl';
import { buildTalkEditUrl } from '../users/mcp/helpers';

const MEDIA_ID_API_URL = 'https://transcripts.lukemcdonald.com/api/media-id';
const MEDIA_ID_TIMEOUT_MS = 5000;
const BACKFILL_PAGE_SIZE = 50;

/**
 * The transcripts service's ID for a link, the same for every link form of one
 * video. Null when the lookup fails, so callers carry on without it.
 */
export async function fetchMediaId(mediaUrl: string) {
  const token = process.env.TRANSCRIPTS_API_TOKEN;

  if (!token) {
    return null;
  }

  try {
    const response = await fetch(MEDIA_ID_API_URL, {
      body: JSON.stringify({ url: mediaUrl }),
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      method: 'POST',
      signal: AbortSignal.timeout(MEDIA_ID_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.warn(`Media ID lookup answered ${response.status}.`);

      return null;
    }

    const { mediaId } = (await response.json()) as { mediaId?: unknown };

    return typeof mediaId === 'string' && mediaId ? mediaId : null;
  } catch {
    console.warn('Media ID lookup failed.');

    return null;
  }
}

export async function scheduleTalkMediaIdFetch(
  ctx: MutationCtx,
  args: { mediaUrl: string; talkId: Id<'talks'> }
) {
  if (hasTalkTranscriptSource(args.mediaUrl)) {
    await ctx.scheduler.runAfter(0, internal.talks.fetchTalkMediaId, args);
  }
}

async function fetchAndSaveTalkMediaId(
  ctx: ActionCtx,
  args: { mediaUrl: string; talkId: Id<'talks'> }
) {
  const mediaId = await fetchMediaId(args.mediaUrl);

  if (mediaId) {
    await ctx.runMutation(internal.talks.saveTalkMediaId, { ...args, mediaId });
  }
}

export const fetchTalkMediaId = internalAction({
  args: { mediaUrl: v.string(), talkId: v.id('talks') },
  handler: async (ctx, args) => {
    await fetchAndSaveTalkMediaId(ctx, args);

    return null;
  },
  returns: v.null(),
});

/** Saves nothing when the talk's link changed during the lookup. */
export const saveTalkMediaId = internalMutation({
  args: { mediaId: v.string(), mediaUrl: v.string(), talkId: v.id('talks') },
  handler: async (ctx, { mediaId, mediaUrl, talkId }) => {
    const talk = await ctx.db.get('talks', talkId);

    if (talk?.mediaUrl === mediaUrl) {
      await ctx.db.patch('talks', talkId, { mediaId });
    }

    return null;
  },
  returns: v.null(),
});

export const listTalksWithoutMediaId = internalQuery({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, { paginationOpts }) => {
    const { continueCursor, isDone, page } = await ctx.db
      .query('talks')
      .withIndex('by_mediaId', (q) => q.eq('mediaId', undefined))
      .paginate(paginationOpts);

    return {
      continueCursor,
      isDone,
      talks: page.map(({ _id, mediaUrl }) => ({ mediaUrl, talkId: _id })),
    };
  },
  returns: v.object({
    continueCursor: v.string(),
    isDone: v.boolean(),
    talks: v.array(v.object({ mediaUrl: v.string(), talkId: v.id('talks') })),
  }),
});

/**
 * Looks up every talk without a media ID, a page at a time. Safe to repeat: a
 * failed lookup stays empty for the next run. Run it with
 * `npx convex run talks:backfillTalkMediaIds`.
 */
export const backfillTalkMediaIds = internalAction({
  args: { cursor: v.optional(v.string()) },
  handler: async (ctx, { cursor }) => {
    const {
      continueCursor,
      isDone,
      talks,
    }: {
      continueCursor: string;
      isDone: boolean;
      talks: { mediaUrl: string; talkId: Id<'talks'> }[];
    } = await ctx.runQuery(internal.talks.listTalksWithoutMediaId, {
      paginationOpts: { cursor: cursor ?? null, numItems: BACKFILL_PAGE_SIZE },
    });

    for (const talk of talks) {
      if (hasTalkTranscriptSource(talk.mediaUrl)) {
        // oxlint-disable-next-line no-await-in-loop -- one request at a time to the service
        await fetchAndSaveTalkMediaId(ctx, talk);
      }
    }

    if (!isDone) {
      await ctx.scheduler.runAfter(0, internal.talks.backfillTalkMediaIds, {
        cursor: continueCursor,
      });
    }

    return null;
  },
  returns: v.null(),
});

/** Groups of talks that share a media ID, for a person to review: `npx convex run talks:listRepeatTalks`. */
export const listRepeatTalks = internalQuery({
  args: {},
  handler: async (ctx) => {
    const talks = await ctx.db
      .query('talks')
      .withIndex('by_mediaId', (q) => q.gt('mediaId', ''))
      .collect();
    const groups = Map.groupBy(talks, (talk) => talk.mediaId ?? '');

    return [...groups]
      .filter(([, group]) => group.length > 1)
      .map(([mediaId, group]) => ({
        mediaId,
        talks: group.map((talk) => ({
          editUrl: buildTalkEditUrl(talk._id),
          status: talk.status,
          title: talk.title,
        })),
      }));
  },
  returns: v.array(
    v.object({
      mediaId: v.string(),
      talks: v.array(
        v.object({
          editUrl: v.string(),
          status: statusType,
          title: v.string(),
        })
      ),
    })
  ),
});

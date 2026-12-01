import { v } from 'convex/values';

import { internal } from '../../../_generated/api';
import { internalMutation } from '../../../_generated/server';

/** Transcript rows carry full text, so cap each page by bytes as well as rows. */
const TALK_TRANSCRIPT_BACKFILL_PAGE_SIZE = 25;
const TALK_TRANSCRIPT_BACKFILL_MAX_BYTES = 8 * 1024 * 1024;

/** Sets hasTranscript on talks that already have a transcript row. Safe to rerun. */
export const backfillTalkHasTranscript = internalMutation({
  args: {
    cursor: v.optional(v.union(v.null(), v.string())),
  },
  handler: async (ctx, args) => {
    const page = await ctx.db.query('talkTranscripts').paginate({
      cursor: args.cursor ?? null,
      maximumBytesRead: TALK_TRANSCRIPT_BACKFILL_MAX_BYTES,
      numItems: TALK_TRANSCRIPT_BACKFILL_PAGE_SIZE,
    });
    const flagged = await Promise.all(
      page.page.map(async (transcript) => {
        const talk = await ctx.db.get('talks', transcript.talkId);

        if (!talk || talk.hasTranscript) {
          return false;
        }

        await ctx.db.patch('talks', talk._id, { hasTranscript: true });

        return true;
      })
    );
    const updated = flagged.filter(Boolean).length;

    if (!page.isDone) {
      await ctx.scheduler.runAfter(
        0,
        internal.talks.backfillTalkHasTranscript,
        { cursor: page.continueCursor }
      );
    }

    return {
      continueCursor: page.continueCursor,
      isDone: page.isDone,
      updated,
    };
  },
  returns: v.object({
    continueCursor: v.string(),
    isDone: v.boolean(),
    updated: v.number(),
  }),
});

import type { Doc } from '../../_generated/dataModel';

import { v } from 'convex/values';

import { internalMutation } from '../../_generated/server';
import { statusType } from '../../lib/validators';
import { isTalkDraftStatus } from './generation/status';
import { buildTalkEditUrl } from './helpers';

function getWaitingSummary({ draftSummary }: Doc<'talks'>) {
  return draftSummary?.trim() && !isTalkDraftStatus(draftSummary)
    ? draftSummary
    : null;
}

/**
 * Lists summaries left over from the old review step, and saves those of the
 * given talks. Never replaces a saved summary. Run by hand, and safe to repeat:
 * `npx convex run talks:saveWaitingSummaries '{"talkIds":["<talks id>"]}'`.
 */
export const saveWaitingSummaries = internalMutation({
  args: { talkIds: v.optional(v.array(v.id('talks'))) },
  handler: async (ctx, { talkIds = [] }) => {
    const talks = await ctx.db.query('talks').collect();
    const waiting = [];

    for (const talk of talks) {
      const waitingSummary = getWaitingSummary(talk);

      if (!waitingSummary) {
        continue;
      }

      const hasSavedSummary = Boolean(talk.summary?.trim());

      if (talkIds.includes(talk._id) && !hasSavedSummary) {
        // oxlint-disable-next-line no-await-in-loop -- a handful of talks
        await ctx.db.patch('talks', talk._id, {
          draftSummary: undefined,
          summary: waitingSummary,
        });
      }

      waiting.push({
        editUrl: buildTalkEditUrl(talk._id),
        hasSavedSummary,
        status: talk.status,
        talkId: talk._id,
        title: talk.title,
        waitingSummary,
      });
    }

    return waiting;
  },
  returns: v.array(
    v.object({
      editUrl: v.string(),
      hasSavedSummary: v.boolean(),
      status: statusType,
      talkId: v.id('talks'),
      title: v.string(),
      waitingSummary: v.string(),
    })
  ),
});

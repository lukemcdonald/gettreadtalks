import type { Doc } from '../../_generated/dataModel';

import { v } from 'convex/values';

import { internalMutation } from '../../_generated/server';
import { statusType } from '../../lib/validators';
import { isTalkDraftStatus } from './generation/status';
import { buildTalkEditUrl } from './helpers';

function toWaitingSummaries(talk: Doc<'talks'>) {
  const { draftSummary } = talk;

  if (!draftSummary?.trim() || isTalkDraftStatus(draftSummary)) {
    return [];
  }

  return [
    {
      editUrl: buildTalkEditUrl(talk._id),
      hasSavedSummary: Boolean(talk.summary?.trim()),
      status: talk.status,
      talkId: talk._id,
      title: talk.title,
      waitingSummary: draftSummary,
    },
  ];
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
    const waiting = talks.flatMap(toWaitingSummaries);
    const named = waiting.filter(
      ({ hasSavedSummary, talkId }) =>
        talkIds.includes(talkId) && !hasSavedSummary
    );

    await Promise.all(
      named.map(({ talkId, waitingSummary }) =>
        ctx.db.patch('talks', talkId, {
          draftSummary: undefined,
          summary: waitingSummary,
        })
      )
    );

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

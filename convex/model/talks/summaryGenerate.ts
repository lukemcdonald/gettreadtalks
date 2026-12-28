import type { Doc, Id } from '../../_generated/dataModel';
import type { ActionCtx } from '../../_generated/server';
import type { TalkSummaryPromptInput } from './summary/prompt';

import { getOneFrom } from 'convex-helpers/server/relationships';
import { v } from 'convex/values';

import { internal } from '../../_generated/api';
import { internalQuery } from '../../_generated/server';
import { getOrThrow } from '../../lib/utils';
import {
  hasReviewedTalkFeature,
  loadTalkFeature,
} from '../talkFeatures/helpers';
import { toGenerateFailure } from './generation/failure';
import { SUMMARY_GENERATE_MESSAGES } from './generation/messages';
import {
  buildTalkSummaryPrompt,
  TALK_SUMMARY_MODEL,
  TALK_SUMMARY_SYSTEM_PROMPT,
  talkSummaryOutputSchema,
} from './summary/prompt';

function toTalkSummarySource(
  speaker: Doc<'speakers'> | null,
  talk: Doc<'talks'>,
  transcript: Doc<'talkTranscripts'> | null
) {
  return {
    mediaUrl: talk.mediaUrl,
    scripture: talk.scripture ?? '',
    sourceDescription: transcript?.sourceDescription ?? '',
    sourceTitle: transcript?.sourceTitle ?? '',
    speaker: speaker ? `${speaker.firstName} ${speaker.lastName}`.trim() : '',
    summary: talk.summary ?? '',
    summaryManuallyEdited: talk.summaryManuallyEditedAt !== undefined,
    // A draft started from a URL alone takes the video's title until it has one.
    title: talk.title || transcript?.sourceTitle || '',
    transcript: transcript?.text?.trim() || null,
  };
}

export const loadTalkDraftSource = internalQuery({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (ctx, { talkId }) => {
    const talk = await getOrThrow(ctx, { id: talkId, table: 'talks' });
    const speaker = talk.speakerId
      ? await getOrThrow(ctx, { id: talk.speakerId, table: 'speakers' })
      : null;
    const transcript = await getOneFrom(
      ctx.db,
      'talkTranscripts',
      'by_talkId',
      talkId
    );
    const feature = await loadTalkFeature(ctx, {
      kind: 'study',
      talkId,
    });

    return {
      ...toTalkSummarySource(speaker, talk, transcript),
      studyBody: feature?.body ?? '',
      studyReviewed: hasReviewedTalkFeature(feature),
    };
  },
  returns: v.object({
    mediaUrl: v.string(),
    scripture: v.string(),
    sourceDescription: v.string(),
    sourceTitle: v.string(),
    speaker: v.string(),
    studyBody: v.string(),
    studyReviewed: v.boolean(),
    summary: v.string(),
    summaryManuallyEdited: v.boolean(),
    title: v.string(),
    transcript: v.union(v.null(), v.string()),
  }),
});

async function generateTalkSummaryObject(input: TalkSummaryPromptInput) {
  const { generateObject } = await import('ai');
  const { object } = await generateObject({
    model: TALK_SUMMARY_MODEL,
    prompt: buildTalkSummaryPrompt(input),
    schema: talkSummaryOutputSchema,
    system: TALK_SUMMARY_SYSTEM_PROMPT,
  });

  return object;
}

export async function saveGeneratedTalkSummary(
  ctx: ActionCtx,
  args: {
    generationRunId?: string;
    source: TalkSummaryPromptInput;
    talkId: Id<'talks'>;
  }
) {
  try {
    const { flags, summary } = await generateTalkSummaryObject(args.source);

    await ctx.runMutation(internal.talks.updateGeneratedTalkSummary, {
      flags,
      generationRunId: args.generationRunId,
      generator: TALK_SUMMARY_MODEL,
      summary,
      talkId: args.talkId,
    });

    return { status: 'success' as const };
  } catch (error) {
    return toGenerateFailure(error, SUMMARY_GENERATE_MESSAGES);
  }
}

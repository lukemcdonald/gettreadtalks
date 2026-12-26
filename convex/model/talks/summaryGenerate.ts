import type { Doc, Id } from '../../_generated/dataModel';
import type { ActionCtx, QueryCtx } from '../../_generated/server';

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
import { TALK_DRAFT_PENDING } from './validators';

export interface TalkSummarySource {
  mediaUrl: string;
  scripture: string;
  sourceDescription: string;
  sourceTitle: string;
  speaker: string;
  summary: string;
  summaryManuallyEdited: boolean;
  title: string;
  transcript: string | null;
}

export type TalkSummaryWithTranscript = TalkSummarySource & {
  transcript: string;
};

const SUMMARY_DRAFT_STATUS_TEXT = new Set<string>([
  TALK_DRAFT_PENDING,
  ...Object.values(SUMMARY_GENERATE_MESSAGES),
]);

function toDraftSummary(talk: Doc<'talks'>) {
  const draft = talk.draftSummary;

  if (!draft || SUMMARY_DRAFT_STATUS_TEXT.has(draft)) {
    return '';
  }

  return draft;
}

function toTalkSummarySource(
  speaker: Doc<'speakers'> | null,
  talk: Doc<'talks'>,
  transcript: Doc<'talkTranscripts'> | null
): TalkSummarySource {
  return {
    mediaUrl: talk.mediaUrl,
    scripture: talk.scripture ?? '',
    sourceDescription: transcript?.sourceDescription ?? '',
    sourceTitle: transcript?.sourceTitle ?? '',
    speaker: speaker ? `${speaker.firstName} ${speaker.lastName}`.trim() : '',
    summary: talk.summary?.trim() ? talk.summary : toDraftSummary(talk),
    summaryManuallyEdited: talk.summaryManuallyEditedAt !== undefined,
    // A draft started from a URL alone takes the video's title until it has one.
    title: talk.title || transcript?.sourceTitle || '',
    transcript: transcript?.text?.trim() || null,
  };
}

async function readTalkSummarySource(
  ctx: QueryCtx,
  args: { talkId: Id<'talks'> }
) {
  const talk = await getOrThrow(ctx, {
    id: args.talkId,
    table: 'talks',
  });
  const speaker = talk.speakerId
    ? await getOrThrow(ctx, { id: talk.speakerId, table: 'speakers' })
    : null;
  const transcript = await getOneFrom(
    ctx.db,
    'talkTranscripts',
    'by_talkId',
    args.talkId
  );

  return toTalkSummarySource(speaker, talk, transcript);
}

export const loadTalkDraftSource = internalQuery({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (ctx, { talkId }) => {
    const source = await readTalkSummarySource(ctx, { talkId });
    const feature = await loadTalkFeature(ctx, {
      kind: 'study',
      talkId,
    });

    return {
      ...source,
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

async function generateTalkSummaryObject(input: {
  scripture: string;
  speaker: string;
  title: string;
  transcript: string;
}) {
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
    source: TalkSummaryWithTranscript;
    talkId: Id<'talks'>;
  }
) {
  try {
    const { summary } = await generateTalkSummaryObject({
      scripture: args.source.scripture,
      speaker: args.source.speaker,
      title: args.source.title,
      transcript: args.source.transcript,
    });

    await ctx.runMutation(internal.talks.updateGeneratedTalkSummary, {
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

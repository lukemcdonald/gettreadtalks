import type { Doc, Id } from '../../_generated/dataModel';
import type { ActionCtx, QueryCtx } from '../../_generated/server';

import { getOneFrom } from 'convex-helpers/server/relationships';
import { ConvexError, v } from 'convex/values';

import { internal } from '../../_generated/api';
import { action, internalQuery } from '../../_generated/server';
import { getOrThrow } from '../../lib/utils';
import { requireAdmin } from '../auth/helpers';
import {
  hasReviewedTalkFeature,
  loadTalkFeature,
} from '../talkFeatures/helpers';
import {
  buildTalkSummaryPrompt,
  NO_TRANSCRIPT_SOURCE_MESSAGE,
  TALK_SUMMARY_MODEL,
  TALK_SUMMARY_SYSTEM_PROMPT,
  talkSummaryOutputSchema,
} from './summary/prompt';
import { loadTranscriptForGenerate } from './transcriptFetch';
import { TALK_DRAFT_PENDING } from './validators';

export const SUMMARY_GENERATE_MESSAGES = {
  ALREADY_REVIEWED: 'This summary has already been edited.',
  NO_TRANSCRIPT_SOURCE: NO_TRANSCRIPT_SOURCE_MESSAGE,
  TOKEN_MISSING: 'Summary service is not configured.',
  UPSTREAM_ERROR: 'Summary service returned an error.',
} as const;

const talkSummaryGenerateErrorCode = v.union(
  v.literal('ALREADY_REVIEWED'),
  v.literal('NO_TRANSCRIPT_SOURCE'),
  v.literal('TOKEN_MISSING'),
  v.literal('UPSTREAM_ERROR')
);

const talkSummaryGenerateFailure = v.object({
  errorCode: talkSummaryGenerateErrorCode,
  message: v.string(),
  status: v.literal('failed'),
});

type TalkSummaryGenerateErrorCode = keyof typeof SUMMARY_GENERATE_MESSAGES;

function toFailedResult(
  errorCode: TalkSummaryGenerateErrorCode,
  message?: string
) {
  return {
    errorCode,
    message: message ?? SUMMARY_GENERATE_MESSAGES[errorCode],
    status: 'failed' as const,
  };
}

function isConflictError(error: unknown) {
  return (
    error instanceof ConvexError &&
    (error.data as { statusCode?: number }).statusCode === 409
  );
}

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

export type TalkGenerateGuardError =
  | 'ALREADY_REVIEWED'
  | 'NO_TRANSCRIPT_SOURCE'
  | 'TOKEN_MISSING';

export async function loadTalkGenerateSource(
  ctx: ActionCtx,
  args: { talkId: Id<'talks'> }
): Promise<
  | TalkSummaryWithTranscript
  | {
      errorCode: TalkGenerateGuardError | 'UPSTREAM_ERROR';
      message?: string;
    }
> {
  const source: TalkSummarySource = await ctx.runQuery(
    internal.talks.loadTalkSummarySource,
    {
      talkId: args.talkId,
    }
  );

  if (source.summaryManuallyEdited) {
    return { errorCode: 'ALREADY_REVIEWED' };
  }

  if (!process.env.AI_GATEWAY_API_KEY) {
    return { errorCode: 'TOKEN_MISSING' };
  }

  const loaded = await loadTranscriptForGenerate(ctx, {
    existingTranscript: source.transcript,
    mediaUrl: source.mediaUrl,
    talkId: args.talkId,
  });

  if ('errorCode' in loaded) {
    return loaded;
  }

  return {
    ...source,
    transcript: loaded.transcript,
  };
}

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

const talkSummarySourceValidator = v.object({
  mediaUrl: v.string(),
  scripture: v.string(),
  sourceDescription: v.string(),
  sourceTitle: v.string(),
  speaker: v.string(),
  summary: v.string(),
  summaryManuallyEdited: v.boolean(),
  title: v.string(),
  transcript: v.union(v.null(), v.string()),
});

export const loadTalkSummarySource = internalQuery({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (ctx, { talkId }) => {
    await requireAdmin(ctx);

    return await readTalkSummarySource(ctx, { talkId });
  },
  returns: talkSummarySourceValidator,
});

export const loadTalkDraftSource = internalQuery({
  args: {
    /** Required so each caller states whether it runs for an admin or as the system. */
    asAdmin: v.boolean(),
    talkId: v.id('talks'),
  },
  handler: async (ctx, { asAdmin, talkId }) => {
    if (asAdmin) {
      await requireAdmin(ctx);
    }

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
  returns: talkSummarySourceValidator.extend({
    studyBody: v.string(),
    studyReviewed: v.boolean(),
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

export const talkSummaryGenerator = {
  generate: generateTalkSummaryObject,
};

export async function saveGeneratedTalkSummary(
  ctx: ActionCtx,
  args: {
    generationRunId?: string;
    source: TalkSummaryWithTranscript;
    talkId: Id<'talks'>;
  }
) {
  let generated: { flags: string[]; summary: string };

  try {
    generated = await talkSummaryGenerator.generate({
      scripture: args.source.scripture,
      speaker: args.source.speaker,
      title: args.source.title,
      transcript: args.source.transcript,
    });
  } catch {
    return toFailedResult('UPSTREAM_ERROR');
  }

  try {
    await ctx.runMutation(internal.talks.updateGeneratedTalkSummary, {
      generationRunId: args.generationRunId,
      generator: TALK_SUMMARY_MODEL,
      summary: generated.summary,
      talkId: args.talkId,
    });
  } catch (error) {
    if (isConflictError(error)) {
      return toFailedResult('ALREADY_REVIEWED');
    }

    return toFailedResult('UPSTREAM_ERROR');
  }

  return {
    flags: generated.flags,
    status: 'success' as const,
    summary: generated.summary,
  };
}

export const generateTalkSummary = action({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (
    ctx,
    { talkId }
  ): Promise<
    | {
        errorCode: TalkSummaryGenerateErrorCode;
        message: string;
        status: 'failed';
      }
    | { flags: string[]; status: 'success'; summary: string }
  > => {
    const source = await loadTalkGenerateSource(ctx, { talkId });

    if (!('transcript' in source)) {
      return toFailedResult(source.errorCode, source.message);
    }

    return await saveGeneratedTalkSummary(ctx, {
      source,
      talkId,
    });
  },
  returns: v.union(
    talkSummaryGenerateFailure,
    v.object({
      flags: v.array(v.string()),
      status: v.literal('success'),
      summary: v.string(),
    })
  ),
});

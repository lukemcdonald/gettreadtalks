import type { Id } from '../../../_generated/dataModel';
import type { ActionCtx } from '../../../_generated/server';
import type { TalkSummaryWithTranscript } from '../../talks/summaryGenerate';

import { ConvexError, v } from 'convex/values';

import { internal } from '../../../_generated/api';
import { action } from '../../../_generated/server';
import {
  NO_TRANSCRIPT_SOURCE_MESSAGE,
  TALK_SUMMARY_MODEL,
} from '../../talks/summary/prompt';
import { loadTranscriptForGenerate } from '../../talks/transcriptFetch';
import { buildTalkStudyPrompt, TALK_STUDY_SYSTEM_PROMPT } from './prompt';

export const STUDY_GENERATE_MESSAGES = {
  ALREADY_REVIEWED: 'This study has already been reviewed.',
  NO_TRANSCRIPT_SOURCE: NO_TRANSCRIPT_SOURCE_MESSAGE,
  TOKEN_MISSING: 'Study service is not configured.',
  UPSTREAM_ERROR: 'Study service returned an error.',
} as const;

const talkStudyGenerateErrorCode = v.union(
  v.literal('ALREADY_REVIEWED'),
  v.literal('NO_TRANSCRIPT_SOURCE'),
  v.literal('TOKEN_MISSING'),
  v.literal('UPSTREAM_ERROR')
);

const talkStudyGenerateFailure = v.object({
  errorCode: talkStudyGenerateErrorCode,
  message: v.string(),
  status: v.literal('failed'),
});

type TalkStudyGenerateErrorCode = keyof typeof STUDY_GENERATE_MESSAGES;

function toFailedResult(
  errorCode: TalkStudyGenerateErrorCode,
  message?: string
) {
  return {
    errorCode,
    message: message ?? STUDY_GENERATE_MESSAGES[errorCode],
    status: 'failed' as const,
  };
}

function isConflictError(error: unknown) {
  return (
    error instanceof ConvexError &&
    (error.data as { statusCode?: number }).statusCode === 409
  );
}

async function generateTalkStudyMarkdown(input: {
  scripture: string;
  speaker: string;
  title: string;
  transcript: string;
}) {
  const { generateText } = await import('ai');
  const { text } = await generateText({
    model: TALK_SUMMARY_MODEL,
    prompt: buildTalkStudyPrompt(input),
    system: TALK_STUDY_SYSTEM_PROMPT,
  });

  return text.trim();
}

export const talkStudyGenerator = {
  generate: generateTalkStudyMarkdown,
};

export async function saveGeneratedTalkStudy(
  ctx: ActionCtx,
  args: {
    generationRunId?: string;
    source: TalkSummaryWithTranscript;
    talkId: Id<'talks'>;
  }
) {
  let body: string;

  try {
    body = await talkStudyGenerator.generate({
      scripture: args.source.scripture,
      speaker: args.source.speaker,
      title: args.source.title,
      transcript: args.source.transcript,
    });
  } catch {
    return toFailedResult('UPSTREAM_ERROR');
  }

  try {
    await ctx.runMutation(internal.talkFeatures.saveTalkFeatureDraft, {
      body,
      generationRunId: args.generationRunId,
      kind: 'study',
      talkId: args.talkId,
    });
  } catch (error) {
    if (isConflictError(error)) {
      return toFailedResult('ALREADY_REVIEWED');
    }

    return toFailedResult('UPSTREAM_ERROR');
  }

  return {
    body,
    status: 'success' as const,
  };
}

export type TalkStudyGenerateResult =
  | {
      errorCode: TalkStudyGenerateErrorCode;
      message: string;
      status: 'failed';
    }
  | { body: string; status: 'success' };

export async function generateTalkStudy(
  ctx: ActionCtx,
  args: { talkId: Id<'talks'> }
): Promise<TalkStudyGenerateResult> {
  const source = await ctx.runQuery(internal.talks.loadTalkDraftSource, {
    asAdmin: true,
    talkId: args.talkId,
  });

  // A filled study may already be live with its talk, so generation never replaces it.
  if (source.studyReviewed || source.studyBody.trim()) {
    return toFailedResult('ALREADY_REVIEWED');
  }

  if (!process.env.AI_GATEWAY_API_KEY) {
    return toFailedResult('TOKEN_MISSING');
  }

  const loaded = await loadTranscriptForGenerate(ctx, {
    existingTranscript: source.transcript,
    mediaUrl: source.mediaUrl,
    talkId: args.talkId,
  });

  if ('errorCode' in loaded) {
    return toFailedResult(loaded.errorCode, loaded.message);
  }

  return await saveGeneratedTalkStudy(ctx, {
    source: { ...source, transcript: loaded.transcript },
    talkId: args.talkId,
  });
}

export const generateStudy = action({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (ctx, { talkId }) => await generateTalkStudy(ctx, { talkId }),
  returns: v.union(
    talkStudyGenerateFailure,
    v.object({
      body: v.string(),
      status: v.literal('success'),
    })
  ),
});

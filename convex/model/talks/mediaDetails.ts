import type { Infer } from 'convex/values';

import { v } from 'convex/values';

import { internal } from '../../_generated/api';
import { action, internalQuery } from '../../_generated/server';
import { hasTalkTranscriptSource } from '../../lib/videoUrl';
import { requireAdmin } from '../auth/helpers';
import {
  buildMediaDetailsPrompt,
  MEDIA_DETAILS_SYSTEM_PROMPT,
  mediaDetailsOutputSchema,
} from './mediaDetails/prompt';
import {
  NO_TRANSCRIPT_SOURCE_MESSAGE,
  TALK_SUMMARY_MODEL,
} from './summary/prompt';
import {
  talkTranscriptFetcher,
  toGenerateTranscriptEnsureFailure,
} from './transcriptFetch';
import { talkTranscriptFetchCost } from './validators';

const GENERATE_TIMEOUT_MS = 60_000;

const mediaDetailsResult = v.union(
  v.object({ message: v.string(), status: v.literal('failed') }),
  v.object({
    cost: v.optional(talkTranscriptFetchCost),
    status: v.literal('needsConfirmation'),
  }),
  /** `serviceUrl` is the URL the service got, which a resume must send again. */
  v.object({
    jobId: v.string(),
    mediaUrl: v.string(),
    serviceUrl: v.string(),
    status: v.literal('processing'),
  }),
  v.object({
    mediaUrl: v.string(),
    sourceDescription: v.optional(v.string()),
    sourceTitle: v.optional(v.string()),
    speakerName: v.optional(v.string()),
    status: v.literal('success'),
    text: v.string(),
    title: v.optional(v.string()),
  })
);

export type MediaDetailsResult = Infer<typeof mediaDetailsResult>;

export const requireAdminAccess = internalQuery({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);

    return null;
  },
  returns: v.null(),
});

async function generateMediaDetailsObject(
  input: Parameters<typeof buildMediaDetailsPrompt>[0]
) {
  const { generateObject } = await import('ai');
  const { object } = await generateObject({
    abortSignal: AbortSignal.timeout(GENERATE_TIMEOUT_MS),
    model: TALK_SUMMARY_MODEL,
    prompt: buildMediaDetailsPrompt(input),
    schema: mediaDetailsOutputSchema,
    system: MEDIA_DETAILS_SYSTEM_PROMPT,
  });

  return object;
}

export const talkMediaDetailsGenerator = {
  generate: generateMediaDetailsObject,
};

/** The video's own title wins; without an AI key or on a model error, only that title is returned. */
async function suggestTitleAndSpeaker(input: {
  sourceDescription: string;
  sourceTitle: string;
  transcript: string;
}) {
  if (!process.env.AI_GATEWAY_API_KEY) {
    return { title: input.sourceTitle || undefined };
  }

  try {
    const generated = await talkMediaDetailsGenerator.generate(input);

    return {
      speakerName: generated.speaker.trim() || undefined,
      title: input.sourceTitle || generated.title.trim() || undefined,
    };
  } catch {
    return { title: input.sourceTitle || undefined };
  }
}

/** Reads a media URL into a transcript, title and speaker for a talk not yet created. Writes nothing. */
export const generateTalkFromMediaUrl = action({
  args: {
    confirmCost: v.optional(v.boolean()),
    mediaUrl: v.string(),
  },
  handler: async (ctx, args): Promise<MediaDetailsResult> => {
    await ctx.runQuery(internal.talks.requireAdminAccess);

    const mediaUrl = args.mediaUrl.trim();

    if (!hasTalkTranscriptSource(mediaUrl)) {
      return { message: NO_TRANSCRIPT_SOURCE_MESSAGE, status: 'failed' };
    }

    const result = await talkTranscriptFetcher.fetch(
      mediaUrl,
      process.env.TRANSCRIPTS_API_TOKEN ?? '',
      { confirm: args.confirmCost }
    );

    if (result.status === 'processing') {
      return {
        jobId: result.jobId,
        mediaUrl,
        serviceUrl: result.mediaUrl,
        status: 'processing',
      };
    }

    if (result.status === 'failed') {
      if (result.errorCode === 'NEEDS_CONFIRMATION') {
        return { cost: result.cost, status: 'needsConfirmation' };
      }

      return {
        message: toGenerateTranscriptEnsureFailure(result).message,
        status: 'failed',
      };
    }

    const sourceTitle = result.title ?? '';
    const sourceDescription = result.description ?? '';
    const suggested = await suggestTitleAndSpeaker({
      sourceDescription,
      sourceTitle,
      transcript: result.text,
    });

    return {
      mediaUrl,
      sourceDescription: result.description,
      sourceTitle: result.title,
      ...suggested,
      status: 'success',
      text: result.text,
    };
  },
  returns: mediaDetailsResult,
});

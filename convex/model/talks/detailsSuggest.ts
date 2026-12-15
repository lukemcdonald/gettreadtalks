import type { Id } from '../../_generated/dataModel';
import type { ActionCtx } from '../../_generated/server';
import type { TalkDetailSuggestions } from './validators';

import { v } from 'convex/values';

import { internal } from '../../_generated/api';
import { action, internalQuery } from '../../_generated/server';
import {
  buildTalkDetailsPrompt,
  TALK_DETAILS_SYSTEM_PROMPT,
  talkDetailsOutputSchema,
} from './details/prompt';
import { TALK_SUMMARY_MODEL } from './summary/prompt';
import { parseTalkFormat } from './validators';

export const DETAILS_SUGGEST_MESSAGES = {
  NO_TRANSCRIPT: 'Suggesting details needs a transcript.',
  TOKEN_MISSING: 'Suggestion service is not configured.',
  UPSTREAM_ERROR: 'Could not suggest details. Try again.',
} as const;

/** The prompt asks for up to three; the model can return more. */
const MAX_SUGGESTED_TOPICS = 3;

/** Upper bound on topics sent to the model; the catalog is far smaller. */
const MAX_TOPICS = 500;
/** Ends the model call well inside the Convex action limit so the run can still store failed. */
const GENERATE_TIMEOUT_MS = 120_000;

interface TalkDetailsSource {
  scripture: string;
  sourceDescription: string;
  sourceTitle: string;
  speaker: string;
  title: string;
  transcript: string;
}

export const loadTopicsForSuggestions = internalQuery({
  args: {},
  handler: async (ctx) => {
    const topics = await ctx.db.query('topics').take(MAX_TOPICS);

    return topics.map(({ _id, slug, title }) => ({ _id, slug, title }));
  },
  returns: v.array(
    v.object({ _id: v.id('topics'), slug: v.string(), title: v.string() })
  ),
});

async function generateTalkDetailsObject(
  input: Parameters<typeof buildTalkDetailsPrompt>[0]
) {
  const { generateObject } = await import('ai');
  const { object } = await generateObject({
    abortSignal: AbortSignal.timeout(GENERATE_TIMEOUT_MS),
    model: TALK_SUMMARY_MODEL,
    prompt: buildTalkDetailsPrompt(input),
    schema: talkDetailsOutputSchema,
    system: TALK_DETAILS_SYSTEM_PROMPT,
  });

  return object;
}

export const talkDetailsGenerator = {
  generate: generateTalkDetailsObject,
};

async function setSuggestions(
  ctx: ActionCtx,
  args: {
    generationRunId?: string;
    talkId: Id<'talks'>;
    value: TalkDetailSuggestions;
  }
): Promise<boolean> {
  return await ctx.runMutation(
    internal.talks.updateTalkDetailSuggestions,
    args
  );
}

/** Generates and stores suggestions, replacing earlier ones. Never writes a talk field. */
export async function saveSuggestedTalkDetails(
  ctx: ActionCtx,
  args: {
    generationRunId?: string;
    source: TalkDetailsSource;
    talkId: Id<'talks'>;
  }
) {
  const { generationRunId, source, talkId } = args;

  // A canceled run stops here, before paying for the model call.
  if (
    !(await setSuggestions(ctx, {
      generationRunId,
      talkId,
      value: { status: 'pending' },
    }))
  ) {
    return { status: 'canceled' as const };
  }

  // Any throw after the pending write must end in failed, or Suggest details shows pending forever.
  try {
    const topics = await ctx.runQuery(internal.talks.loadTopicsForSuggestions);
    const generated = await talkDetailsGenerator.generate({
      ...source,
      topics,
    });
    const topicIdsBySlug = new Map(
      topics.map((topic) => [topic.slug, topic._id])
    );
    const topicIds = [
      ...new Set(
        generated.topics.flatMap(
          (slug) => topicIdsBySlug.get(slug.trim()) ?? []
        )
      ),
    ].slice(0, MAX_SUGGESTED_TOPICS);
    const generatedAt = Date.now();

    await setSuggestions(ctx, {
      generationRunId,
      talkId,
      value: {
        format: parseTalkFormat(generated.format.trim()),
        generatedAt,
        scripture: generated.scripture.trim() || undefined,
        speakerName: generated.speakerName.trim() || undefined,
        status: 'ready',
        title: source.sourceTitle.trim() || generated.title.trim() || undefined,
        topicIds,
      },
    });

    return { generatedAt, status: 'success' as const };
  } catch {
    const message = DETAILS_SUGGEST_MESSAGES.UPSTREAM_ERROR;

    await setSuggestions(ctx, {
      generationRunId,
      talkId,
      value: { message, status: 'failed' },
    });

    return { message, status: 'failed' as const };
  }
}

export const suggestTalkDetails = action({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (
    ctx,
    { talkId }
  ): Promise<
    | { message: string; status: 'failed' }
    | { generatedAt: number; status: 'success' }
  > => {
    const source = await ctx.runQuery(internal.talks.loadTalkSummarySource, {
      talkId,
    });

    if (!source.transcript) {
      return {
        message: DETAILS_SUGGEST_MESSAGES.NO_TRANSCRIPT,
        status: 'failed',
      };
    }

    if (!process.env.AI_GATEWAY_API_KEY) {
      return {
        message: DETAILS_SUGGEST_MESSAGES.TOKEN_MISSING,
        status: 'failed',
      };
    }

    const result = await saveSuggestedTalkDetails(ctx, {
      source: { ...source, transcript: source.transcript },
      talkId,
    });

    return result.status === 'canceled'
      ? { message: DETAILS_SUGGEST_MESSAGES.UPSTREAM_ERROR, status: 'failed' }
      : result;
  },
  returns: v.union(
    v.object({ message: v.string(), status: v.literal('failed') }),
    v.object({ generatedAt: v.number(), status: v.literal('success') })
  ),
});

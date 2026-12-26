import type { Id } from '../../_generated/dataModel';
import type { ActionCtx, MutationCtx, QueryCtx } from '../../_generated/server';
import type {
  TranscriptFetchCost,
  TranscriptFetchErrorCode,
} from './validators';

import { getOneFrom } from 'convex-helpers/server/relationships';
import { v } from 'convex/values';

import { internal } from '../../_generated/api';
import {
  internalAction,
  internalMutation,
  internalQuery,
} from '../../_generated/server';
import { hasTalkTranscriptSource } from '../../lib/videoUrl';
import { NO_TRANSCRIPT_SOURCE_MESSAGE } from './summary/prompt';
import {
  fetchPageTranscript,
  isMinistryPageUrl,
} from './transcript/ministryPage';

export async function loadLatestTalkTranscriptFetch(
  ctx: MutationCtx | QueryCtx,
  { talkId }: { talkId: Id<'talks'> }
) {
  return await ctx.db
    .query('talkTranscriptFetches')
    .withIndex('by_talkId', (q) => q.eq('talkId', talkId))
    .order('desc')
    .first();
}

async function isTalkAutoDrafting(
  ctx: MutationCtx,
  { talkId }: { talkId: Id<'talks'> }
) {
  const transcript = await getOneFrom(
    ctx.db,
    'talkTranscripts',
    'by_talkId',
    talkId
  );

  if (transcript?.text?.trim()) {
    return false;
  }

  const latest = await loadLatestTalkTranscriptFetch(ctx, { talkId });

  return latest?.status !== 'canceled' && latest?.continueDraft === true;
}

export async function createPendingTalkTranscriptFetch(
  ctx: MutationCtx,
  args: {
    continueDraft?: boolean;
    generationRunId?: string;
    jobId?: string;
    talkId: Id<'talks'>;
  }
) {
  const continueDraft =
    args.continueDraft === true || (await isTalkAutoDrafting(ctx, args));

  const runId = await ctx.db.insert('talkTranscriptFetches', {
    checkedAt: Date.now(),
    ...(continueDraft ? { continueDraft } : {}),
    generationRunId: args.generationRunId,
    ...(args.jobId ? { jobId: args.jobId } : {}),
    status: 'pending',
    talkId: args.talkId,
  });

  return { continueDraft, runId };
}

const TRANSCRIPTS_API_URL =
  'https://transcripts.lukemcdonald.com/api/transcripts';

const TRANSCRIPT_FETCH_MESSAGES: Record<TranscriptFetchErrorCode, string> = {
  JOB_NOT_FOUND:
    'The transcript job expired before it finished. Fetch the transcript again.',
  NEEDS_CONFIRMATION:
    'This media has no captions, so its transcript must be generated from the audio, which costs credits.',
  NO_TRANSCRIPT: 'No transcript is available for this talk.',
  NOT_FOUND: 'The video was not found. It may be deleted or private.',
  OVER_BUDGET:
    'Generating this transcript would cost more credits than are left this month.',
  PROVIDER_AUTH_FAILED: 'Transcript service is not configured correctly.',
  PROVIDER_ERROR: 'Transcript service returned an error.',
  QUOTA_EXCEEDED: 'The transcript service is out of transcription credits.',
  QUOTA_EXHAUSTED: 'The monthly transcript quota has been used up.',
  RATE_LIMITED: 'Too many transcript requests.',
  RESTRICTED: 'The video needs sign-in or is age or region restricted.',
  TIMED_OUT: 'The transcript took too long to fetch.',
  UNSUPPORTED_URL: 'The transcript service does not support this media URL.',
};

export const TRANSCRIPT_CONFIRM_COST_MESSAGE =
  'This transcript must be generated from the audio, which costs credits.';

export const TRANSCRIPT_OVER_BUDGET_MESSAGE =
  'There are not enough transcript credits left this month. The Transcript tab shows when they reset.';

export const TRANSCRIPT_PROCESSING_MESSAGE =
  'The transcript is still being generated. Try again in a few minutes.';

/** The service's suggested wait when a still-processing answer names none. */
const PROCESSING_RETRY_MS = 15_000;

/** One run at a time: a pending run may already be paying, even before the service returns a job. */
export async function loadPendingTalkTranscriptFetch(
  ctx: MutationCtx | QueryCtx,
  { talkId }: { talkId: Id<'talks'> }
) {
  const runs = await ctx.db
    .query('talkTranscriptFetches')
    .withIndex('by_talkId', (q) => q.eq('talkId', talkId))
    .collect();

  return runs.find((run) => run.status === 'pending') ?? null;
}

/** `mediaUrl` is the URL the service got, which a resume must send again, so a ministry page is not read twice. */
interface TranscriptFetchProcessing {
  jobId: string;
  mediaUrl: string;
  retryAfter?: number;
  status: 'processing';
}

interface TranscriptFetchSuccess {
  description?: string;
  status: 'success';
  text: string;
  title?: string;
}

type TranscriptFetchResult =
  | TranscriptFetchFailure
  | TranscriptFetchProcessing
  | TranscriptFetchSuccess;

/** Scripture usually sits near the top; the cap bounds storage and the prompt. */
const MAX_DESCRIPTION_LENGTH = 2000;

function parseOptionalText(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function toSuccessResult(
  text: string,
  data: Record<string, unknown>
): TranscriptFetchSuccess {
  const description = parseOptionalText(data.description).slice(
    0,
    MAX_DESCRIPTION_LENGTH
  );
  const title = parseOptionalText(data.title);

  return {
    ...(description ? { description } : {}),
    status: 'success',
    text,
    ...(title ? { title } : {}),
  };
}

function toFailedResult(
  errorCode: TranscriptFetchErrorCode,
  { cost, retryAfter }: { cost?: TranscriptFetchCost; retryAfter?: number } = {}
): TranscriptFetchFailure {
  return {
    ...(cost ? { cost } : {}),
    errorCode,
    message: TRANSCRIPT_FETCH_MESSAGES[errorCode],
    ...(retryAfter ? { retryAfter } : {}),
    status: 'failed',
  };
}

function isTranscriptFetchErrorCode(
  value: unknown
): value is TranscriptFetchErrorCode {
  return (
    typeof value === 'string' && Object.hasOwn(TRANSCRIPT_FETCH_MESSAGES, value)
  );
}

function parseRetryAfter(value: unknown) {
  const retryAfter = typeof value === 'string' ? Date.parse(value) : Number.NaN;

  return Number.isFinite(retryAfter) ? retryAfter : undefined;
}

function parseCredits(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : undefined;
}

function parseTranscriptFetchCost(
  value: unknown
): TranscriptFetchCost | undefined {
  if (!value || typeof value !== 'object') {
    return;
  }

  const cost = value as Record<string, unknown>;
  const creditsResetAt = parseRetryAfter(cost.creditsResetAt);

  if (creditsResetAt === undefined) {
    return;
  }

  const fields = {
    creditsLeft: parseCredits(cost.creditsLeft),
    durationSeconds: parseCredits(cost.durationSeconds),
    estimatedCredits: parseCredits(cost.estimatedCredits),
  };

  return {
    ...Object.fromEntries(
      Object.entries(fields).filter(([, field]) => field !== undefined)
    ),
    creditsResetAt,
  };
}

/** An unconfirmed call never says over budget, so an estimate above the credits left is treated as one. */
function toCostFailure(
  code: 'NEEDS_CONFIRMATION' | 'OVER_BUDGET',
  value: unknown
): TranscriptFetchFailure {
  const cost = parseTranscriptFetchCost(value);
  const isOverBudget =
    code === 'OVER_BUDGET' ||
    (cost?.estimatedCredits !== undefined &&
      cost.creditsLeft !== undefined &&
      cost.estimatedCredits > cost.creditsLeft);

  if (isOverBudget) {
    return toFailedResult('OVER_BUDGET', {
      cost,
      retryAfter: cost?.creditsResetAt,
    });
  }

  return toFailedResult('NEEDS_CONFIRMATION', { cost });
}

/** Unknown failures, including INVALID_REQUEST, become PROVIDER_ERROR. */
function toTranscriptFetchResult(
  response: Response,
  body: unknown,
  mediaUrl: string
): TranscriptFetchResult {
  const data = (body ?? {}) as Record<string, unknown>;
  const text = parseOptionalText(data.text);

  if (response.ok && text) {
    return toSuccessResult(text, data);
  }

  if (response.status === 401) {
    return toFailedResult('PROVIDER_AUTH_FAILED');
  }

  if (data.code === 'PROCESSING' && typeof data.jobId === 'string') {
    return {
      jobId: data.jobId,
      mediaUrl,
      retryAfter: parseRetryAfter(data.retryAfter),
      status: 'processing',
    };
  }

  if (data.code === 'NEEDS_CONFIRMATION' || data.code === 'OVER_BUDGET') {
    return toCostFailure(data.code, data.cost);
  }

  return toFailedResult(
    isTranscriptFetchErrorCode(data.code) ? data.code : 'PROVIDER_ERROR',
    { retryAfter: parseRetryAfter(data.retryAfter) }
  );
}

/** `confirm` approves the cost of generating; a resumed job never needs it again. A ministry page is read first, and only the media it links reaches the API. */
export async function fetchTranscript(
  mediaUrl: string,
  token: string,
  { confirm, jobId }: { confirm?: boolean; jobId?: string } = {}
): Promise<TranscriptFetchResult> {
  try {
    let url = mediaUrl;

    if (isMinistryPageUrl(mediaUrl)) {
      const page = await fetchPageTranscript(mediaUrl);

      if ('text' in page) {
        return { status: 'success', text: page.text };
      }

      if ('errorCode' in page) {
        return toFailedResult(page.errorCode);
      }

      url = page.mediaUrl;
    }

    if (!token) {
      return toFailedResult('PROVIDER_AUTH_FAILED');
    }

    const response = await fetch(TRANSCRIPTS_API_URL, {
      body: JSON.stringify({
        ...(confirm && !jobId ? { confirm: true } : {}),
        ...(jobId ? { jobId } : {}),
        url,
      }),
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      method: 'POST',
    });
    const body: unknown = await response.json().catch(() => null);

    return toTranscriptFetchResult(response, body, url);
  } catch {
    return toFailedResult('PROVIDER_ERROR');
  }
}

export interface TranscriptFetchFailure {
  cost?: TranscriptFetchCost;
  errorCode: TranscriptFetchErrorCode;
  message: string;
  retryAfter?: number;
  status: 'failed';
}

function toCompleteTalkTranscriptFetchArgs(
  result: Exclude<TranscriptFetchResult, TranscriptFetchProcessing>,
  runId: Id<'talkTranscriptFetches'>,
  talkId: Id<'talks'>
) {
  return {
    runId,
    talkId,
    ...(result.status === 'failed'
      ? {
          cost: result.cost,
          errorCode: result.errorCode,
          message: result.message,
          retryAfter: result.retryAfter,
          status: 'failed' as const,
        }
      : {
          sourceDescription: result.description,
          sourceTitle: result.title,
          status: 'success' as const,
          text: result.text,
        }),
  };
}

export async function fetchAndCompleteTalkTranscript(
  ctx: ActionCtx,
  args: {
    confirm?: boolean;
    continueDraft?: boolean;
    generationRunId?: string;
    jobId?: string;
    mediaUrl: string;
    runId: Id<'talkTranscriptFetches'>;
    talkId: Id<'talks'>;
  }
): Promise<TranscriptFetchResult> {
  const result = await fetchTranscript(
    args.mediaUrl,
    process.env.TRANSCRIPTS_API_TOKEN ?? '',
    { confirm: args.confirm, jobId: args.jobId }
  );

  if (result.status === 'processing') {
    await ctx.runMutation(internal.talks.saveTalkTranscriptFetchJob, {
      jobId: result.jobId,
      runId: args.runId,
    });
    await ctx.scheduler.runAfter(
      Math.max(
        (result.retryAfter ?? Date.now() + PROCESSING_RETRY_MS) - Date.now(),
        0
      ),
      internal.talks.fetchTalkTranscript,
      {
        ...(args.continueDraft ? { continueDraft: true } : {}),
        ...(args.generationRunId
          ? { generationRunId: args.generationRunId }
          : {}),
        jobId: result.jobId,
        mediaUrl: result.mediaUrl,
        runId: args.runId,
        talkId: args.talkId,
      }
    );

    return result;
  }

  await ctx.runMutation(internal.talks.completeTalkTranscriptFetch, {
    ...toCompleteTalkTranscriptFetchArgs(result, args.runId, args.talkId),
    ...(args.continueDraft ? { keepExistingTranscript: true } : {}),
  });

  return result;
}

export const saveTalkTranscriptFetchJob = internalMutation({
  args: {
    jobId: v.string(),
    runId: v.id('talkTranscriptFetches'),
  },
  handler: async (ctx, { jobId, runId }) => {
    // A changed media URL deletes the run while the service is still answering.
    if (await ctx.db.get(runId)) {
      await ctx.db.patch(runId, { checkedAt: Date.now(), jobId });
    }

    return null;
  },
  returns: v.null(),
});

/** Starts a run, or returns null while another run is still pending. */
export const insertPendingTalkTranscriptFetch = internalMutation({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (ctx, { talkId }) => {
    if (await loadPendingTalkTranscriptFetch(ctx, { talkId })) {
      return null;
    }

    const { runId } = await createPendingTalkTranscriptFetch(ctx, { talkId });

    return runId;
  },
  returns: v.union(v.id('talkTranscriptFetches'), v.null()),
});

export const isTalkTranscriptFetchPending = internalQuery({
  args: { runId: v.id('talkTranscriptFetches') },
  handler: async (ctx, { runId }) => {
    const run = await ctx.db.get(runId);

    return run?.status === 'pending';
  },
  returns: v.boolean(),
});

export const fetchTalkTranscript = internalAction({
  args: {
    confirm: v.optional(v.boolean()),
    continueDraft: v.optional(v.boolean()),
    generationRunId: v.optional(v.string()),
    jobId: v.optional(v.string()),
    mediaUrl: v.string(),
    runId: v.id('talkTranscriptFetches'),
    talkId: v.id('talks'),
  },
  handler: async (ctx, args) => {
    if (
      !(await ctx.runQuery(internal.talks.isTalkTranscriptFetchPending, {
        runId: args.runId,
      }))
    ) {
      return null;
    }

    const draftArgs = {
      generationRunId: args.generationRunId,
      talkId: args.talkId,
    };

    if (args.continueDraft) {
      const source: { transcript: string | null } = await ctx.runQuery(
        internal.talks.loadTalkDraftSource,
        { asAdmin: false, talkId: args.talkId }
      );

      if (source.transcript?.trim()) {
        await ctx.runMutation(internal.talks.completeTalkTranscriptFetch, {
          runId: args.runId,
          status: 'success',
          talkId: args.talkId,
        });
        await ctx.scheduler.runAfter(
          0,
          internal.talks.draftTalkFromTranscript,
          draftArgs
        );

        return null;
      }
    }

    const result = await fetchAndCompleteTalkTranscript(ctx, args);

    if (args.continueDraft && result.status === 'success') {
      await ctx.scheduler.runAfter(
        0,
        internal.talks.draftTalkFromTranscript,
        draftArgs
      );
    }

    return null;
  },
  returns: v.null(),
});

export type EnsureTalkTranscriptResult =
  | TranscriptFetchFailure
  | { status: 'processing' }
  | {
      errorCode: 'NO_TRANSCRIPT_SOURCE';
      message: string;
      status: 'failed';
    }
  | { status: 'success'; text: string };

export interface GenerateTranscriptEnsureFailure {
  errorCode: 'NO_TRANSCRIPT_SOURCE' | 'UPSTREAM_ERROR';
  message: string;
}

export function toGenerateTranscriptEnsureFailure(
  ensured: Exclude<EnsureTalkTranscriptResult, { status: 'success' }>
): GenerateTranscriptEnsureFailure {
  if (ensured.status === 'processing') {
    return {
      errorCode: 'UPSTREAM_ERROR',
      message: TRANSCRIPT_PROCESSING_MESSAGE,
    };
  }

  if (
    ensured.errorCode === 'NO_TRANSCRIPT_SOURCE' ||
    ensured.errorCode === 'UNSUPPORTED_URL'
  ) {
    return {
      errorCode: 'NO_TRANSCRIPT_SOURCE',
      message: NO_TRANSCRIPT_SOURCE_MESSAGE,
    };
  }

  if (ensured.errorCode === 'NEEDS_CONFIRMATION') {
    return {
      errorCode: 'UPSTREAM_ERROR',
      message: TRANSCRIPT_CONFIRM_COST_MESSAGE,
    };
  }

  if (ensured.errorCode === 'OVER_BUDGET') {
    return {
      errorCode: 'UPSTREAM_ERROR',
      message: TRANSCRIPT_OVER_BUDGET_MESSAGE,
    };
  }

  return {
    errorCode: 'UPSTREAM_ERROR',
    message: ensured.message,
  };
}

interface TranscriptEnsureArgs {
  existingTranscript: string | null;
  mediaUrl: string;
  talkId: Id<'talks'>;
}

export async function loadTranscriptForGenerate(
  ctx: ActionCtx,
  args: TranscriptEnsureArgs
): Promise<{ transcript: string } | GenerateTranscriptEnsureFailure> {
  const ensured = await ensureTalkTranscriptText(ctx, args);

  if (ensured.status === 'success') {
    return {
      transcript: ensured.text,
    };
  }

  return toGenerateTranscriptEnsureFailure(ensured);
}

export async function ensureTalkTranscriptText(
  ctx: ActionCtx,
  args: TranscriptEnsureArgs
): Promise<EnsureTalkTranscriptResult> {
  const trimmed = args.existingTranscript?.trim();

  if (trimmed) {
    return {
      status: 'success',
      text: trimmed,
    };
  }

  if (!hasTalkTranscriptSource(args.mediaUrl)) {
    return {
      errorCode: 'NO_TRANSCRIPT_SOURCE',
      message: NO_TRANSCRIPT_SOURCE_MESSAGE,
      status: 'failed',
    };
  }

  const run = await ctx.runMutation(
    internal.talks.insertPendingTalkTranscriptFetch,
    { talkId: args.talkId }
  );

  if (!run) {
    return { status: 'processing' };
  }

  return await fetchAndCompleteTalkTranscript(ctx, {
    mediaUrl: args.mediaUrl,
    runId: run,
    talkId: args.talkId,
  });
}

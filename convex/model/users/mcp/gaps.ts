import type { Doc } from '../../../_generated/dataModel';
import type { QueryCtx } from '../../../_generated/server';
import type { StatusType } from '../../../lib/types';
import type {
  TalkGenerationStage,
  TalkGenerationStatus,
} from '../../talks/generation/status';
import type { mcpContentGaps, mcpTalkGaps } from './validators';
import type { PaginationOptions, PaginationResult } from 'convex/server';
import type { Infer } from 'convex/values';

import { ConvexError } from 'convex/values';

import { loadFullPage } from '../../../lib/utils';
import {
  buildTalkEditUrl,
  enrichWithTopics,
  talksByStatusQuery,
} from '../../talks/helpers';
import { RUN_LIMIT_MS } from './constants';
import {
  hasRunDied,
  isBetweenSteps,
  loadTalkByIdOrEditUrl,
  loadTalkStages,
} from './drafts';
import { buildMcpTalk, loadTalkBySlugs } from './helpers';

export type TalkGaps = Infer<typeof mcpTalkGaps>;
type ContentGaps = Infer<typeof mcpContentGaps>;
type Step = TalkGaps['transcript'];

const PAGE_SIZE = 25;

const LIST_ORDER = ['draft', 'published'] as const satisfies StatusType[];

/** A placeholder topic. Renaming it on the site changes its slug. */
const UNCATEGORIZED_TOPIC_SLUG = 'uncategorized';

const INCOMPLETE_NOTICE =
  'Incomplete: there may be more talks to check. Say so to the user, and call again with cursor set to continueCursor to go on.';

const STALLED_MESSAGE = `No progress for over ${RUN_LIMIT_MS / 60_000} minutes. The admin can cancel it on the edit page and start it again.`;

type StageKind = TalkGenerationStage['kind'];
type RunningKind = Extract<StageKind, 'fetching' | 'generating' | 'waiting'>;
type RestingKind = Exclude<StageKind, RunningKind | 'ready' | 'saved'>;

const SAVED_STEP = { message: null, state: 'saved' } as const satisfies Step;

const RESTING_STATES = {
  failed: 'failed',
  missing: 'missing',
  off: 'failed',
  unavailable: 'not_possible',
} as const satisfies Record<RestingKind, Step['state']>;

function isRunningKind(kind: StageKind): kind is RunningKind {
  return kind === 'fetching' || kind === 'generating' || kind === 'waiting';
}

function toRunningStep(args: {
  hasDied: boolean;
  isSaved: boolean;
  message: string | null;
}): Step {
  const { hasDied, isSaved, message } = args;

  if (!hasDied) {
    return { message, state: 'working' };
  }

  return isSaved ? SAVED_STEP : { message: STALLED_MESSAGE, state: 'stalled' };
}

function toRestingStep(
  kind: RestingKind,
  args: { isQueued: boolean; message: string | null }
): Step {
  const { isQueued, message } = args;

  if (isQueued && kind === 'missing') {
    return { message, state: 'working' };
  }

  if (isQueued && (kind === 'failed' || kind === 'off')) {
    return { message: null, state: 'working' };
  }

  return { message, state: RESTING_STATES[kind] };
}

function toGapStep(
  stage: TalkGenerationStage,
  args: { hasDied: boolean; isQueued: boolean; isSaved: boolean }
): Step {
  const { hasDied, isQueued, isSaved } = args;
  const { kind } = stage;
  const message = stage.message ?? null;

  if (kind === 'ready' || kind === 'saved') {
    return SAVED_STEP;
  }

  if (isRunningKind(kind)) {
    return toRunningStep({ hasDied, isSaved, message });
  }

  return toRestingStep(kind, { isQueued, message });
}

function getSaved(args: {
  stages: TalkGenerationStatus;
  study: Doc<'talkFeatures'> | null;
  talk: Doc<'talks'>;
}) {
  const { stages, study, talk } = args;

  return {
    study: Boolean(study?.body.trim()) && study?.status !== 'draft',
    summary: Boolean(talk.summary?.trim()),
    transcript:
      talk.hasTranscript === true || stages.transcript.kind === 'ready',
  };
}

function getMissing(args: {
  saved: ReturnType<typeof getSaved>;
  talk: Doc<'talks'>;
  topicSlugs: string[];
}) {
  const { saved, talk, topicSlugs } = args;
  const isSermon = (talk.format ?? 'sermon') === 'sermon';
  const isMissing = {
    transcript: !saved.transcript,
    // oxlint-disable-next-line sort-keys -- the order an admin works in
    summary: !saved.summary,
    study: !saved.study,
    topics: topicSlugs.every((slug) => slug === UNCATEGORIZED_TOPIC_SLUG),
    scripture: isSermon && !talk.scripture?.trim(),
  } satisfies Record<TalkGaps['missing'][number], boolean>;

  return (Object.keys(isMissing) as TalkGaps['missing']).filter(
    (item) => isMissing[item]
  );
}

function getRunState(args: {
  fetch: Doc<'talkTranscriptFetches'> | null;
  now: number;
  stages: TalkGenerationStatus;
  talk: Doc<'talks'>;
}) {
  const { fetch, now, stages, talk } = args;
  const hasDied = hasRunDied({ fetch, now });
  const isRunLive =
    !hasDied &&
    fetch?.generationRunId !== undefined &&
    fetch.generationRunId === talk.generationRunId;

  return {
    hasDied,
    isFetching: isRunLive && fetch.status === 'pending',
    isMovingOn: !hasDied && isBetweenSteps({ fetch, stages, talk }),
    isWritingSummary: isRunLive && stages.summary.kind === 'generating',
  };
}

function buildGapSteps(args: {
  fetch: Doc<'talkTranscriptFetches'> | null;
  now: number;
  saved: ReturnType<typeof getSaved>;
  stages: TalkGenerationStatus;
  talk: Doc<'talks'>;
}): Pick<TalkGaps, 'study' | 'summary' | 'transcript'> {
  const { saved, stages } = args;
  const { hasDied, isFetching, isMovingOn, isWritingSummary } =
    getRunState(args);
  const isNext = (stage: TalkGenerationStage) =>
    isMovingOn && stage.kind === 'missing';
  const isStudyHidden = stages.study.kind === 'saved' && !saved.study;

  return {
    study: isStudyHidden
      ? { message: null, state: 'needs_review' }
      : toGapStep(stages.study, {
          hasDied,
          isQueued: isFetching || isWritingSummary || isNext(stages.study),
          isSaved: saved.study,
        }),
    summary: toGapStep(stages.summary, {
      hasDied,
      isQueued: isFetching || isNext(stages.summary),
      isSaved: saved.summary,
    }),
    transcript:
      stages.transcript.kind === 'waiting'
        ? { message: stages.transcript.message ?? null, state: 'needs_admin' }
        : toGapStep(stages.transcript, {
            hasDied,
            isQueued: false,
            isSaved: saved.transcript,
          }),
  };
}

async function loadTalkGaps(
  ctx: QueryCtx,
  args: { now: number; talk: Doc<'talks'> }
): Promise<TalkGaps> {
  const { now, talk } = args;
  const [{ fetch, stages, study }, speaker, [{ topicSlugs }]] =
    await Promise.all([
      loadTalkStages(ctx, { talk }),
      talk.speakerId ? ctx.db.get('speakers', talk.speakerId) : null,
      enrichWithTopics(ctx, { talks: [talk] }),
    ]);
  const saved = getSaved({ stages, study, talk });
  const { speakerName, url } = buildMcpTalk({ speaker, talk });

  return {
    ...buildGapSteps({ fetch, now, saved, stages, talk }),
    editUrl: buildTalkEditUrl(talk._id),
    format: talk.format ?? null,
    missing: getMissing({ saved, talk, topicSlugs }),
    speakerName,
    status: talk.status,
    talkId: talk._id,
    title: talk.title || null,
    url: talk.status === 'published' ? url : null,
  };
}

async function loadTalkByPublicUrl(ctx: QueryCtx, args: { talk: string }) {
  const { speakerSlug, talkSlug } =
    args.talk.match(/\/talks\/(?<speakerSlug>[^/?#]+)\/(?<talkSlug>[^/?#\s]+)/u)
      ?.groups ?? {};

  if (!speakerSlug || !talkSlug) {
    return null;
  }

  const { talk } = await loadTalkBySlugs(ctx, { speakerSlug, talkSlug });

  return talk;
}

export async function loadTalkGapsByReference(
  ctx: QueryCtx,
  args: { now: number; talk: string }
) {
  const talk =
    (await loadTalkByIdOrEditUrl(ctx, args)) ??
    (await loadTalkByPublicUrl(ctx, args));

  if (!talk) {
    throw new ConvexError(
      'No talk matches that talkId or link. Use a talkId or link from this list, or a talk link from search_talks.'
    );
  }

  return await loadTalkGaps(ctx, { now: args.now, talk });
}

export async function loadTalkGapsPage(
  ctx: QueryCtx,
  args: {
    missing?: TalkGaps['missing'];
    now: number;
    paginationOpts: PaginationOptions;
    status: StatusType;
  }
) {
  const { missing = [], now, paginationOpts, status } = args;
  const talks =
    status === 'draft'
      ? ctx.db
          .query('talks')
          .withIndex('by_status', (q) => q.eq('status', status))
          .order('desc')
      : talksByStatusQuery(ctx, { status });
  const { continueCursor, isDone, page } = await talks.paginate(paginationOpts);
  const rows = await Promise.all(
    page.map((talk) => loadTalkGaps(ctx, { now, talk }))
  );

  const isListed = (row: TalkGaps) => {
    if (missing.length > 0) {
      return row.missing.some((item) => missing.includes(item));
    }

    return status === 'draft' || row.missing.length > 0;
  };

  return { continueCursor, isDone, page: rows.filter(isListed) };
}

function parseCursor(args: { cursor?: string; status?: StatusType }) {
  const { cursor, status } = args;

  if (!cursor) {
    return { cursor: null, status: status ?? LIST_ORDER[0] };
  }

  const separator = cursor.indexOf(':');
  const cursorStatus = LIST_ORDER.find(
    (value) => value === cursor.slice(0, separator)
  );

  if (!cursorStatus || (status && status !== cursorStatus)) {
    throw new ConvexError(
      'That cursor does not belong to this list. Use continueCursor from the last call with the same filters, or leave cursor out to start again.'
    );
  }

  return { cursor: cursor.slice(separator + 1) || null, status: cursorStatus };
}

/** Fills a page across drafts and published talks. Convex pages one list per query. */
export async function listContentGaps(
  loadPage: (args: {
    paginationOpts: PaginationOptions;
    status: StatusType;
  }) => Promise<PaginationResult<TalkGaps>>,
  args: { cursor?: string; status?: StatusType }
): Promise<ContentGaps> {
  const start = parseCursor(args);
  const statuses = args.status
    ? [args.status]
    : LIST_ORDER.slice(LIST_ORDER.indexOf(start.status));
  const talks: TalkGaps[] = [];

  for (const status of statuses) {
    const cursor = status === start.status ? start.cursor : null;

    if (talks.length === PAGE_SIZE) {
      return {
        continueCursor: `${status}:`,
        notice: INCOMPLETE_NOTICE,
        talks,
      };
    }

    // oxlint-disable-next-line no-await-in-loop -- published talks fill what drafts leave
    const result = await loadFullPage(
      (paginationOpts) => loadPage({ paginationOpts, status }),
      (page) => page,
      { cursor, numItems: PAGE_SIZE - talks.length }
    );
    talks.push(...result.page);

    if (!result.isDone) {
      return {
        continueCursor: `${status}:${result.continueCursor}`,
        notice: INCOMPLETE_NOTICE,
        talks,
      };
    }
  }

  return { continueCursor: null, notice: null, talks };
}

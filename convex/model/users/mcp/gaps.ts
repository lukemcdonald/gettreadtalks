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

import { getOneFrom } from 'convex-helpers/server/relationships';
import { ConvexError } from 'convex/values';

import { loadFullPage, loadTalkBySpeakerAndSlug } from '../../../lib/utils';
import {
  buildTalkEditUrl,
  enrichWithTopics,
  talksByStatusQuery,
} from '../../talks/helpers';
import {
  hasRunDied,
  isBetweenSteps,
  loadTalkByIdOrEditUrl,
  loadTalkStages,
} from './drafts';
import { buildMcpTalk } from './helpers';

export type TalkGaps = Infer<typeof mcpTalkGaps>;
type ContentGaps = Infer<typeof mcpContentGaps>;
type Step = TalkGaps['transcript'];

const PAGE_SIZE = 25;

/** Drafts first, since most have no publish date to sort by. */
const LIST_ORDER = ['draft', 'published'] as const satisfies StatusType[];

/** A placeholder topic. Renaming it on the site changes its slug. */
const UNCATEGORIZED_TOPIC_SLUG = 'uncategorized';

const INCOMPLETE_NOTICE =
  'Incomplete: there may be more talks to check. Say so to the user, and call again with cursor set to continueCursor to go on.';

const STALLED_MESSAGE =
  'No progress for over 15 minutes. The admin can cancel it on the edit page and start it again.';

function toStep(
  stage: TalkGenerationStage,
  args: { hasDied: boolean; isQueued: boolean; isSaved: boolean }
): Step {
  const { hasDied, isQueued, isSaved } = args;
  const message = stage.message ?? null;

  switch (stage.kind) {
    case 'ready':
    case 'saved': {
      return { message: null, state: 'saved' };
    }
    case 'draft': {
      return { message, state: 'needs_review' };
    }
    case 'fetching':
    case 'generating':
    case 'waiting': {
      // Only a study waits here, behind the summary.
      if (!hasDied) {
        return { message, state: 'working' };
      }

      return isSaved
        ? { message: null, state: 'saved' }
        : { message: STALLED_MESSAGE, state: 'stalled' };
    }
    case 'unavailable': {
      return { message, state: 'not_possible' };
    }
    case 'failed':
    case 'off': {
      return isQueued
        ? { message: null, state: 'working' }
        : { message, state: 'failed' };
    }
    default: {
      return { message, state: isQueued ? 'working' : 'missing' };
    }
  }
}

/** What the site can use now, whatever a run in progress is doing. */
function getSaved(args: {
  stages: TalkGenerationStatus;
  study: Doc<'talkFeatures'> | null;
  talk: Doc<'talks'>;
}) {
  const { stages, study, talk } = args;

  return {
    study: Boolean(study?.body.trim()) && study?.status !== 'draft',
    summary: Boolean(talk.summary?.trim()),
    transcript: stages.transcript.kind === 'ready',
  };
}

function getMissing(args: {
  isSaved: ReturnType<typeof getSaved>;
  talk: Doc<'talks'>;
  topicSlugs: string[];
}) {
  const { isSaved, talk, topicSlugs } = args;
  const isSermon = (talk.format ?? 'sermon') === 'sermon';
  const isMissing = {
    transcript: !isSaved.transcript,
    // oxlint-disable-next-line sort-keys -- the order an admin works in
    summary: !isSaved.summary,
    study: !isSaved.study,
    topics: topicSlugs.every((slug) => slug === UNCATEGORIZED_TOPIC_SLUG),
    scripture: isSermon && !talk.scripture?.trim(),
  } satisfies Record<TalkGaps['missing'][number], boolean>;

  return (Object.keys(isMissing) as TalkGaps['missing']).filter(
    (item) => isMissing[item]
  );
}

function toSteps(args: {
  fetch: Doc<'talkTranscriptFetches'> | null;
  isSaved: ReturnType<typeof getSaved>;
  now: number;
  stages: TalkGenerationStatus;
  study: Doc<'talkFeatures'> | null;
  talk: Doc<'talks'>;
}): Pick<TalkGaps, 'study' | 'summary' | 'transcript'> {
  const { fetch, isSaved, now, stages, study, talk } = args;
  const hasDied = hasRunDied({ fetch, now });
  const isRunLive =
    !hasDied &&
    fetch?.generationRunId !== undefined &&
    fetch.generationRunId === talk.generationRunId;
  const isFetching = isRunLive && fetch?.status === 'pending';
  const isWritingSummary = isRunLive && stages.summary.kind === 'generating';
  const isMovingOn = !hasDied && isBetweenSteps({ fetch, stages, talk });
  // The public site hides a legacy study until an admin saves it.
  const isStudyHidden =
    stages.study.kind === 'saved' && study?.status === 'draft';

  return {
    study: isStudyHidden
      ? { message: null, state: 'needs_review' }
      : toStep(stages.study, {
          hasDied,
          isQueued:
            isFetching ||
            isWritingSummary ||
            (isMovingOn && stages.study.kind === 'missing'),
          isSaved: isSaved.study,
        }),
    summary: toStep(stages.summary, {
      hasDied,
      isQueued: isFetching || (isMovingOn && stages.summary.kind === 'missing'),
      isSaved: isSaved.summary,
    }),
    transcript:
      stages.transcript.kind === 'waiting'
        ? { message: stages.transcript.message ?? null, state: 'needs_admin' }
        : toStep(stages.transcript, {
            hasDied,
            isQueued: false,
            isSaved: isSaved.transcript,
          }),
  };
}

/** Reads the raw talk: the shared speaker helpers strip the fields that hold failures. */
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
  const isSaved = getSaved({ stages, study, talk });
  const { speakerName, url } = buildMcpTalk({ speaker, talk });

  return {
    ...toSteps({ fetch, isSaved, now, stages, study, talk }),
    editUrl: buildTalkEditUrl(talk._id),
    format: talk.format ?? null,
    missing: getMissing({ isSaved, talk, topicSlugs }),
    speakerName,
    status: talk.status,
    talkId: talk._id,
    title: talk.title || null,
    url: talk.status === 'published' ? url : null,
  };
}

async function loadTalkByPublicUrl(ctx: QueryCtx, args: { talk: string }) {
  const { speakerSlug, talkSlug } =
    args.talk.match(/\/talks\/(?<speakerSlug>[^/?#]+)\/(?<talkSlug>[^/?#]+)/u)
      ?.groups ?? {};
  const speaker = speakerSlug
    ? await getOneFrom(ctx.db, 'speakers', 'by_slug', speakerSlug)
    : null;

  return speaker && talkSlug
    ? await loadTalkBySpeakerAndSlug(ctx, {
        slug: talkSlug,
        speakerId: speaker._id,
      })
    : null;
}

export async function loadOneTalkGaps(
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

/** One page of one status. Talks that do not match are dropped, so a page can be short. */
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

    // A complete draft still needs publishing, and a new chat must be able to find it.
    return status === 'draft' || row.missing.length > 0;
  };

  return { continueCursor, isDone, page: rows.filter(isListed) };
}

/** A cursor names the status being read, then the Convex cursor within it. */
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

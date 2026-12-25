import type { Doc, Id } from '../../../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../../../_generated/server';
import type {
  TalkGenerationStage,
  TalkGenerationStageKind,
  TalkGenerationStatus,
} from '../../talks/generation/status';
import type {
  mcpTalkDraftProgress,
  mcpTalkDraftUpdateArgs,
} from './validators';
import type { Infer, ObjectType } from 'convex/values';

import { ConvexError } from 'convex/values';

import { getSpeakerMatch } from '../../../lib/speakerMatch';
import { getOrThrow, slugify } from '../../../lib/utils';
import {
  loadTalkFeature,
  toTalkFeatureProgress,
} from '../../talkFeatures/helpers';
import { getTalkGenerationStatus } from '../../talks/generation/status';
import {
  buildTalkEditUrl,
  enrichWithTopics,
  loadTalkWithSameMedia,
} from '../../talks/helpers';
import { saveTalkUpdate } from '../../talks/mutations';
import { loadLatestTalkTranscriptFetch } from '../../talks/transcriptFetch';
import {
  assertTitleIsFree,
  formatSpeakerName,
  loadSpeakerAndTopics,
} from './helpers';

type Progress = Infer<typeof mcpTalkDraftProgress>['progress'];
type StepState = Progress['steps']['transcript']['state'];

/** Longer than a Convex action can run, so work still marked as running after this has died. */
const RUN_LIMIT_MS = 15 * 60 * 1000;

const NOTHING_SAVED = 'Nothing was saved.';

const STEP_STATES = {
  draft: 'done',
  failed: 'failed',
  fetching: 'working',
  generating: 'working',
  missing: 'not_run',
  off: 'failed',
  ready: 'done',
  saved: 'done',
  unavailable: 'failed',
  waiting: 'needs_admin',
} as const satisfies Record<TalkGenerationStageKind, StepState>;

/** Finds a talk by its ID or edit link, whatever its status. */
export async function loadTalkByIdOrEditUrl(
  ctx: QueryCtx,
  args: { talk: string }
) {
  const reference = args.talk.trim();
  const id = reference.match(/\/manage\/talks\/(?<id>[^/?#]+)/u)?.groups?.id;
  const talkId = ctx.db.normalizeId('talks', id ?? reference);

  return talkId ? await ctx.db.get('talks', talkId) : null;
}

async function loadDraft(ctx: QueryCtx, args: { talk: string }) {
  const talk = await loadTalkByIdOrEditUrl(ctx, args);

  if (!talk) {
    throw new ConvexError(
      'No talk matches that talkId or edit link. Ask the user for the edit link of the draft.'
    );
  }

  if (talk.status !== 'draft') {
    throw new ConvexError(
      `This talk is already published, so it can only be changed on its edit page: ${buildTalkEditUrl(talk._id)}`
    );
  }

  return talk;
}

async function loadMcpTalkDraft(ctx: QueryCtx, args: { talkId: Id<'talks'> }) {
  const talk = await getOrThrow(ctx, { id: args.talkId, table: 'talks' });
  const [speaker, [enriched]] = await Promise.all([
    talk.speakerId ? ctx.db.get('speakers', talk.speakerId) : null,
    enrichWithTopics(ctx, { talks: [talk] }),
  ]);

  return {
    createdAt: new Date(talk._creationTime).toISOString(),
    editUrl: buildTalkEditUrl(talk._id),
    format: talk.format ?? null,
    mediaUrl: talk.mediaUrl,
    scripture: talk.scripture || null,
    speakerName: speaker ? formatSpeakerName(speaker) : null,
    status: 'draft' as const,
    talkId: talk._id,
    title: talk.title || null,
    topics: enriched?.topicSlugs ?? [],
  };
}

async function loadSuggestions(ctx: QueryCtx, args: { talk: Doc<'talks'> }) {
  const suggestions = args.talk.detailSuggestions;

  if (suggestions?.status !== 'ready') {
    return null;
  }

  const [speakers, topics] = await Promise.all([
    ctx.db.query('speakers').collect(),
    Promise.all(
      (suggestions.topicIds ?? []).map((topicId) =>
        ctx.db.get('topics', topicId)
      )
    ),
  ]);

  const match = getSpeakerMatch(speakers, suggestions.speakerName);

  return {
    format: suggestions.format ?? null,
    scripture: suggestions.scripture ?? null,
    speakerName: suggestions.speakerName ?? null,
    speakerSlug: match?.speaker?.slug ?? null,
    title: suggestions.title ?? null,
    topics: topics.flatMap((topic) => topic?.slug ?? []),
  };
}

function toStep(stage: TalkGenerationStage, args: { hasDied: boolean }) {
  const state = STEP_STATES[stage.kind];

  return {
    message: stage.message ?? null,
    state: args.hasDied && state === 'working' ? 'not_run' : state,
  };
}

/**
 * No step is marked while a run moves from one to the next, and details come
 * last. A transcript fetched on its own has no run, so nothing follows it.
 */
export function isBetweenSteps(args: {
  fetch: Doc<'talkTranscriptFetches'> | null;
  stages: TalkGenerationStatus;
  talk: Doc<'talks'>;
}) {
  const { fetch, stages, talk } = args;

  return (
    fetch?.status === 'success' &&
    fetch.generationRunId !== undefined &&
    fetch.generationRunId === talk.generationRunId &&
    talk.hasTranscript === true &&
    stages.details.kind === 'missing' &&
    // Details never run while the drafting service is off.
    stages.study.kind !== 'off' &&
    stages.summary.kind !== 'off'
  );
}

function getProgress(args: {
  fetch: Doc<'talkTranscriptFetches'> | null;
  now: number;
  stages: TalkGenerationStatus;
  talk: Doc<'talks'>;
}): Progress {
  const { stages } = args;
  const hasDied = hasRunDied(args);
  const steps = {
    details: toStep(stages.details, { hasDied }),
    // A waiting study is queued behind the summary, not waiting on the admin.
    study:
      stages.study.kind === 'waiting'
        ? { message: null, state: 'not_run' as const }
        : toStep(stages.study, { hasDied }),
    summary: toStep(stages.summary, { hasDied }),
    transcript: toStep(stages.transcript, { hasDied }),
  };
  const states = new Set<StepState>(
    Object.values(steps).map((step) => step.state)
  );

  if (states.has('working') || (!hasDied && isBetweenSteps(args))) {
    return { state: 'working', steps };
  }

  if (states.has('needs_admin')) {
    return { state: 'needs_admin', steps };
  }

  if (states.has('failed')) {
    return { state: 'failed', steps };
  }

  return { state: states.has('not_run') ? 'stopped' : 'finished', steps };
}

/** Whether a talk's work has shown no progress for longer than it can run. */
export function hasRunDied(args: {
  fetch: Doc<'talkTranscriptFetches'> | null;
  now: number;
}) {
  const { fetch, now } = args;

  return fetch !== null && now - fetch.checkedAt > RUN_LIMIT_MS;
}

export async function loadTalkStages(
  ctx: QueryCtx,
  args: { talk: Doc<'talks'> }
) {
  const { talk } = args;
  const [fetch, study] = await Promise.all([
    loadLatestTalkTranscriptFetch(ctx, { talkId: talk._id }),
    loadTalkFeature(ctx, { kind: 'study', talkId: talk._id }),
  ]);
  const stages = getTalkGenerationStatus({
    detailSuggestions: talk.detailSuggestions,
    draftStudy: talk.draftStudy,
    draftSummary: talk.draftSummary,
    fetch,
    hasTranscript: talk.hasTranscript === true,
    mediaUrl: talk.mediaUrl,
    study: toTalkFeatureProgress(study),
    summary: talk.summary,
  });

  return { fetch, stages, study };
}

/** Reads only: checking on a draft never starts work or spends credits. */
export async function loadTalkDraftProgress(
  ctx: QueryCtx,
  args: { now: number; talk: string }
) {
  const talk = await loadDraft(ctx, args);
  const talkId = talk._id;
  const [{ fetch, stages }, suggestions, details, possibleRepeatTalk] =
    await Promise.all([
      loadTalkStages(ctx, { talk }),
      loadSuggestions(ctx, { talk }),
      loadMcpTalkDraft(ctx, { talkId }),
      loadTalkWithSameMedia(ctx, {
        excludeId: talkId,
        mediaId: talk.mediaId,
        mediaUrl: talk.mediaUrl,
      }),
    ]);

  return {
    possibleRepeatEditUrl: possibleRepeatTalk
      ? buildTalkEditUrl(possibleRepeatTalk._id)
      : null,
    progress: getProgress({ fetch, now: args.now, stages, talk }),
    suggestions,
    talk: details,
  };
}

type DraftField = NonNullable<
  ObjectType<typeof mcpTalkDraftUpdateArgs>['replace']
>[number];

interface DraftChange {
  next: string | undefined;
  saved: string | null | undefined;
  /** The saved value as the refusal shows it, when it is stored as an ID. */
  savedLabel?: string | null;
}

function formatUnapprovedChanges(args: {
  changes: Record<DraftField, DraftChange>;
  replace: DraftField[];
}) {
  return (Object.keys(args.changes) as DraftField[])
    .filter((field) => {
      const { next, saved } = args.changes[field];

      return next && saved && next !== saved && !args.replace.includes(field);
    })
    .map((field) => {
      const { saved, savedLabel } = args.changes[field];

      return `${field} (${savedLabel ?? saved})`;
    })
    .join('; ');
}

function formatTopics(slugs: string[]) {
  return slugs.toSorted().join(', ');
}

/**
 * The slug a draft gets with its new title. A slug made from the old title
 * follows the new one until the talk has been published at that address.
 */
function getNextSlug(args: { talk: Doc<'talks'>; title: string }) {
  const { talk, title } = args;
  const isFromTitle = talk.slug === slugify(talk.title);

  return !talk.slug || (isFromTitle && talk.publishedAt === undefined)
    ? slugify(title)
    : talk.slug;
}

export async function updateTalkDraft(
  ctx: MutationCtx,
  args: ObjectType<typeof mcpTalkDraftUpdateArgs>
) {
  const talk = await loadDraft(ctx, args);
  const scripture = args.scripture?.trim() || undefined;
  const title = args.title?.trim() || undefined;
  const { speaker, topics } = await loadSpeakerAndTopics(ctx, {
    refusal: NOTHING_SAVED,
    speaker: args.speaker,
    topics: args.topics,
  });

  if (!(args.format || scripture || speaker || title || topics.length > 0)) {
    throw new ConvexError(
      `${NOTHING_SAVED} Give at least one of title, speaker, scripture, format, or topics. Clearing a detail is only possible on the edit page: ${buildTalkEditUrl(talk._id)}`
    );
  }

  const current = await loadMcpTalkDraft(ctx, { talkId: talk._id });
  const unapproved = formatUnapprovedChanges({
    changes: {
      format: { next: args.format, saved: talk.format },
      scripture: { next: scripture, saved: talk.scripture },
      speaker: {
        next: speaker?._id,
        saved: talk.speakerId,
        savedLabel: current.speakerName,
      },
      title: { next: title, saved: talk.title },
      topics: {
        next: formatTopics(topics.map((topic) => topic.slug)),
        saved: formatTopics(current.topics),
      },
    },
    replace: args.replace ?? [],
  });

  if (unapproved) {
    throw new ConvexError(
      `${NOTHING_SAVED} These already have a different value: ${unapproved}. Ask the user whether to replace them. If so, call again and list those details in replace. Otherwise leave them out.`
    );
  }

  const slug = getNextSlug({ talk, title: title ?? talk.title });
  await assertTitleIsFree(ctx, {
    refusal: NOTHING_SAVED,
    slug,
    speakerId: speaker?._id ?? talk.speakerId,
    talkId: talk._id,
  });
  await saveTalkUpdate(ctx, {
    format: args.format,
    scripture,
    slug: slug || undefined,
    speakerId: speaker?._id,
    talkId: talk._id,
    title,
    topicIds: topics.length > 0 ? topics.map((topic) => topic._id) : undefined,
  });

  return await loadMcpTalkDraft(ctx, { talkId: talk._id });
}

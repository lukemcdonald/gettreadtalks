import type { Doc, Id } from '../../_generated/dataModel';
import type { MutationCtx } from '../../_generated/server';
import type { StatusType } from '../../lib/types';
import type { TalkDetailSuggestions } from './validators';
import type { Infer } from 'convex/values';

import { getOneFrom } from 'convex-helpers/server/relationships';
import { v } from 'convex/values';

import { internal } from '../../_generated/api';
import { internalMutation, mutation } from '../../_generated/server';
import {
  throwConvexError,
  throwDuplicateSlug,
  throwNotFound,
  throwValidationError,
} from '../../lib/errors';
import { getPublishedAt, isFuturePublishedAt } from '../../lib/publishedAt';
import {
  getOrThrow,
  slugify,
  talkSlugExistsForSpeaker,
  toWritableStatus,
} from '../../lib/utils';
import { statusType } from '../../lib/validators';
import { hasTalkTranscriptSource } from '../../lib/videoUrl';
import { requireAdmin } from '../auth/helpers';
import { deleteClipWithRelations } from '../clips/helpers';
import { clearTalkDraftStep, isStaleGenerationRun } from './autoDraft';
import { deleteTalkWithRelations, insertTalkTranscript } from './helpers';
import { talkFields, talkTranscriptFields } from './schema';
import {
  createPendingTalkTranscriptFetch,
  loadLatestTalkTranscriptFetch,
  loadPendingTalkTranscriptFetch,
  TRANSCRIPT_PROCESSING_MESSAGE,
} from './transcriptFetch';
import {
  TALK_DRAFT_PENDING,
  talkDetailSuggestions,
  talkFormat,
  talkTranscriptFetchCost,
  talkTranscriptFetchErrorCode,
} from './validators';

function assignTalkFormat(
  updates: Partial<Doc<'talks'>>,
  format: Doc<'talks'>['format'] | null | undefined
) {
  if (format === undefined) {
    return;
  }

  updates.format = format ?? undefined;
}

async function setTalkTopics(
  ctx: MutationCtx,
  args: {
    talkId: Id<'talks'>;
    topicIds: Id<'topics'>[];
  }
) {
  const uniqueTopicIds = [...new Set(args.topicIds)];

  await Promise.all(
    uniqueTopicIds.map((topicId) =>
      getOrThrow(ctx, {
        id: topicId,
        table: 'topics',
      })
    )
  );

  const existing = await ctx.db
    .query('talksOnTopics')
    .withIndex('by_talkId', (q) => q.eq('talkId', args.talkId))
    .collect();

  const existingIds = new Set(existing.map((row) => row.topicId));
  const nextIds = new Set(uniqueTopicIds);

  await Promise.all(
    existing
      .filter((row) => !nextIds.has(row.topicId))
      .map((row) => ctx.db.delete(row._id))
  );

  await Promise.all(
    uniqueTopicIds
      .filter((topicId) => !existingIds.has(topicId))
      .map((topicId) =>
        ctx.db.insert('talksOnTopics', {
          talkId: args.talkId,
          topicId,
        })
      )
  );
}

/** An empty slug falls back to the title, and a draft with neither has no slug yet. */
async function applyTalkSlugUpdate(
  ctx: MutationCtx,
  args: {
    rawSlug: string;
    speakerId?: Id<'speakers'>;
    talk: Doc<'talks'>;
    title: string;
    updates: Partial<Doc<'talks'>>;
  }
) {
  const newSlug = slugify(args.rawSlug) || slugify(args.title);

  if (newSlug === args.talk.slug) {
    return;
  }

  if (
    newSlug &&
    args.speakerId &&
    (await talkSlugExistsForSpeaker(ctx, {
      excludeId: args.talk._id,
      slug: newSlug,
      speakerId: args.speakerId,
    }))
  ) {
    throwDuplicateSlug(
      'A talk with this slug already exists for this speaker',
      'slug'
    );
  }

  args.updates.slug = newSlug;
}

/** Drafts may be missing anything but the media URL; a published talk needs all of this. */
async function assertTalkPublishable(
  ctx: MutationCtx,
  talk: Pick<Doc<'talks'>, 'mediaUrl' | 'slug' | 'speakerId' | 'title'> & {
    _id?: Id<'talks'>;
  }
) {
  if (!talk.mediaUrl.trim()) {
    throwValidationError('Media URL is required to publish', 'mediaUrl');
  }

  if (!talk.title.trim()) {
    throwValidationError('Title is required to publish', 'title');
  }

  if (!talk.speakerId) {
    throwValidationError('Speaker is required to publish', 'speakerId');
  }

  if (!talk.slug) {
    throwValidationError('Slug is required to publish', 'slug');
  }

  if (
    await talkSlugExistsForSpeaker(ctx, {
      excludeId: talk._id,
      slug: talk.slug,
      speakerId: talk.speakerId,
    })
  ) {
    throwDuplicateSlug(
      'A talk with this slug already exists for this speaker',
      'slug'
    );
  }
}

function publishedAtForTalk({
  currentPublishedAt,
  requestedPublishedAt,
  status,
  wasPublished,
}: {
  currentPublishedAt?: number;
  requestedPublishedAt?: null | number;
  status: StatusType;
  wasPublished?: boolean;
}): number | undefined {
  const publishedAt = getPublishedAt({
    currentPublishedAt,
    requestedPublishedAt,
    status,
    wasPublished,
  });

  if (publishedAt !== undefined && isFuturePublishedAt(publishedAt)) {
    throwValidationError('Publish date cannot be in the future', 'publishedAt');
  }

  return publishedAt;
}

const prefetchedTalkTranscript = v.object({
  jobId: v.optional(v.string()),
  mediaUrl: v.string(),
  serviceUrl: v.optional(v.string()),
  sourceDescription: v.optional(v.string()),
  sourceTitle: v.optional(v.string()),
  text: v.optional(v.string()),
});

/** A run is going while its transcript fetch, a draft step or its suggestions are still pending. */
async function isTalkGenerationPending(ctx: MutationCtx, talk: Doc<'talks'>) {
  return (
    talk.draftSummary === TALK_DRAFT_PENDING ||
    talk.draftStudy === TALK_DRAFT_PENDING ||
    talk.detailSuggestions?.status === 'pending' ||
    (await loadPendingTalkTranscriptFetch(ctx, { talkId: talk._id })) !== null
  );
}

/** Saves the new run's id on the talk, so every earlier run's saves are dropped. */
async function createTalkGenerationRunId(
  ctx: MutationCtx,
  { talkId }: { talkId: Id<'talks'> }
) {
  const generationRunId = crypto.randomUUID();

  await ctx.db.patch(talkId, { generationRunId });

  return generationRunId;
}

/**
 * Fetches the transcript, then drafts the summary, study and detail
 * suggestions. A transcript fetched for this URL before create is saved, and a
 * still-processing job (prefetched, or left by a canceled run) is resumed, so
 * neither is paid for twice.
 */
async function startTalkGenerationRun(
  ctx: MutationCtx,
  args: {
    mediaUrl: string;
    prefetchedTranscript?: Infer<typeof prefetchedTalkTranscript>;
    talkId: Id<'talks'>;
  }
) {
  const { mediaUrl, talkId } = args;
  const prefetched =
    args.prefetchedTranscript?.mediaUrl.trim() === mediaUrl.trim()
      ? args.prefetchedTranscript
      : undefined;
  const text = prefetched?.text?.trim();

  // The scheduled fetch skips the service when a transcript is already saved.
  if (text) {
    await insertTalkTranscript(ctx, {
      fields: {
        fetchedAt: Date.now(),
        source: 'youtube_captions',
        sourceDescription: prefetched?.sourceDescription,
        sourceTitle: prefetched?.sourceTitle,
        status: 'done',
        talkId,
        text,
      },
    });
  }

  const latest = await loadLatestTalkTranscriptFetch(ctx, { talkId });
  // A changed media URL deletes canceled fetches, so this job is for the same media.
  const canceledJob =
    latest?.status === 'canceled' && latest.jobId
      ? { jobId: latest.jobId, mediaUrl }
      : undefined;
  const prefetchedJob =
    !text && prefetched?.jobId && prefetched.serviceUrl
      ? { jobId: prefetched.jobId, mediaUrl: prefetched.serviceUrl }
      : undefined;
  const job = prefetchedJob ?? canceledJob;
  const generationRunId = await createTalkGenerationRunId(ctx, { talkId });
  const { runId } = await createPendingTalkTranscriptFetch(ctx, {
    continueDraft: true,
    jobId: job?.jobId,
    talkId,
  });

  await ctx.scheduler.runAfter(0, internal.talks.fetchTalkTranscript, {
    continueDraft: true,
    generationRunId,
    mediaUrl,
    runId,
    talkId,
    ...job,
  });
}

/**
 * Create a new talk.
 */
export const createTalk = mutation({
  args: {
    ...v
      .object(talkFields)
      .pick(
        'collectionId',
        'collectionOrder',
        'featured',
        'format',
        'mediaUrl',
        'publishedAt',
        'scripture',
        'speakerId'
      ).fields,
    /** A transcript, or a still-processing job, fetched for `mediaUrl` before the talk existed. */
    prefetchedTranscript: v.optional(prefetchedTalkTranscript),
    status: v.optional(statusType),
    title: v.optional(v.string()),
    topicIds: v.optional(v.array(v.id('topics'))),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const {
      prefetchedTranscript,
      publishedAt: requestedPublishedAt,
      topicIds,
      ...talkArgs
    } = args;
    const title = talkArgs.title?.trim() ?? '';
    const slug = slugify(title);

    if (
      slug &&
      talkArgs.speakerId &&
      (await talkSlugExistsForSpeaker(ctx, {
        slug,
        speakerId: talkArgs.speakerId,
      }))
    ) {
      throwDuplicateSlug(
        'Talk with this title already exists for this speaker',
        'title'
      );
    }

    const status = talkArgs.status
      ? toWritableStatus(talkArgs.status)
      : 'draft';
    const publishedAt = publishedAtForTalk({
      requestedPublishedAt,
      status,
    });

    if (status === 'published') {
      await assertTalkPublishable(ctx, { ...talkArgs, slug, title });
    }

    const talkId = await ctx.db.insert('talks', {
      ...talkArgs,
      publishedAt,
      slug,
      status,
      title,
    });

    if (topicIds !== undefined) {
      await setTalkTopics(ctx, {
        talkId,
        topicIds,
      });
    }

    // Talks with a media URL draft the transcript, summary, and study in the background.
    if (hasTalkTranscriptSource(talkArgs.mediaUrl)) {
      await startTalkGenerationRun(ctx, {
        mediaUrl: talkArgs.mediaUrl,
        prefetchedTranscript,
        talkId,
      });
    }

    return talkId;
  },
  returns: v.id('talks'),
});

/** Failed and canceled fetches describe the old media URL, so a new URL starts clean. */
async function clearEndedTranscriptFetches(
  ctx: MutationCtx,
  { talkId }: { talkId: Id<'talks'> }
) {
  const fetches = await ctx.db
    .query('talkTranscriptFetches')
    .withIndex('by_talkId', (q) => q.eq('talkId', talkId))
    .collect();

  await Promise.all(
    fetches
      .filter((row) => row.status === 'failed' || row.status === 'canceled')
      .map((row) => ctx.db.delete(row._id))
  );
}

/**
 * Publish a talk once its media URL, title, speaker and slug are set.
 */
export const publishTalk = mutation({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (ctx, { talkId }) => {
    await requireAdmin(ctx);

    const talk = await getOrThrow(ctx, { id: talkId, table: 'talks' });

    await assertTalkPublishable(ctx, talk);

    await ctx.db.patch(talkId, {
      publishedAt: publishedAtForTalk({
        currentPublishedAt: talk.publishedAt,
        status: 'published',
        wasPublished: talk.status === 'published',
      }),
      status: 'published',
      updatedAt: Date.now(),
    });

    return null;
  },
  returns: v.null(),
});

/**
 * Take a talk off the site. Its publish date stays for the next publish.
 */
export const unpublishTalk = mutation({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (ctx, { talkId }) => {
    await requireAdmin(ctx);
    await getOrThrow(ctx, { id: talkId, table: 'talks' });
    await ctx.db.patch(talkId, { status: 'draft', updatedAt: Date.now() });

    return null;
  },
  returns: v.null(),
});

/**
 * Update an existing talk.
 */
export const updateTalk = mutation({
  args: {
    collectionId: v.optional(v.id('collections')),
    collectionOrder: v.optional(v.number()),
    featured: v.optional(v.boolean()),
    format: v.optional(v.union(v.null(), talkFormat)),
    mediaUrl: v.optional(v.string()),
    publishedAt: v.optional(v.union(v.null(), v.number())),
    scripture: v.optional(v.string()),
    slug: v.optional(v.string()),
    speakerId: v.optional(v.id('speakers')),
    status: v.optional(statusType),
    summary: v.optional(v.string()),
    talkId: v.id('talks'),
    title: v.optional(v.string()),
    topicIds: v.optional(v.array(v.id('topics'))),
  },
  handler: async (ctx, args) => {
    const {
      format,
      publishedAt: requestedPublishedAt,
      slug: rawSlug,
      status,
      summary,
      talkId,
      topicIds,
      ...rest
    } = args;

    await requireAdmin(ctx);

    const updates: Partial<Doc<'talks'>> = rest;

    if (status !== undefined) {
      updates.status = toWritableStatus(status);
    }

    assignTalkFormat(updates, format);
    const talk = await getOrThrow(ctx, {
      id: talkId,
      table: 'talks',
    });
    if (updates.title !== undefined) {
      updates.title = updates.title.trim();
    }

    if (rawSlug !== undefined || !talk.slug) {
      await applyTalkSlugUpdate(ctx, {
        rawSlug: rawSlug ?? talk.slug,
        speakerId: updates.speakerId ?? talk.speakerId,
        talk,
        title: updates.title ?? talk.title,
        updates,
      });
    }

    if ((updates.status ?? talk.status) === 'published') {
      await assertTalkPublishable(ctx, { ...talk, ...updates });
    }

    updates.publishedAt = publishedAtForTalk({
      currentPublishedAt: talk.publishedAt,
      requestedPublishedAt,
      status: updates.status ?? talk.status,
      wasPublished: talk.status === 'published',
    });
    updates.updatedAt = Date.now();

    if (summary !== undefined) {
      Object.assign(updates, getTalkSummaryPatch(talk, summary));
    }

    await ctx.db.patch(talkId, updates);

    if (summary !== undefined) {
      await clearTalkDraftStep(ctx, {
        step: 'summary',
        talkId,
      });
    }

    if (topicIds !== undefined) {
      await setTalkTopics(ctx, {
        talkId,
        topicIds,
      });
    }

    if (
      updates.mediaUrl !== undefined &&
      updates.mediaUrl.trim() !== talk.mediaUrl.trim()
    ) {
      await clearEndedTranscriptFetches(ctx, { talkId });
    }

    return talkId;
  },
  returns: v.id('talks'),
});

/** Runs transcript, summary, study and detail suggestions again; filled content is kept. */
export const startTalkGeneration = mutation({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (ctx, { talkId }) => {
    await requireAdmin(ctx);

    const talk = await getOrThrow(ctx, { id: talkId, table: 'talks' });
    const transcript = await getOneFrom(
      ctx.db,
      'talkTranscripts',
      'by_talkId',
      talkId
    );

    if (!(transcript?.text?.trim() || hasTalkTranscriptSource(talk.mediaUrl))) {
      throwValidationError(
        'Add a media URL with a transcript source to generate.',
        'mediaUrl'
      );
    }

    if (await isTalkGenerationPending(ctx, talk)) {
      throwValidationError('Generation is already running.');
    }

    await startTalkGenerationRun(ctx, { mediaUrl: talk.mediaUrl, talkId });

    return null;
  },
  returns: v.null(),
});

/**
 * Stops a run. Finished steps keep their output; the step running now has its
 * result dropped, and a transcript job keeps its id for the next run to resume.
 */
export const cancelTalkGeneration = mutation({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (ctx, { talkId }) => {
    await requireAdmin(ctx);

    const talk = await getOrThrow(ctx, { id: talkId, table: 'talks' });
    const pendingFetch = await loadPendingTalkTranscriptFetch(ctx, { talkId });

    if (pendingFetch) {
      await ctx.db.patch(pendingFetch._id, {
        checkedAt: Date.now(),
        status: 'canceled',
      });
    }

    await ctx.db.patch(talkId, {
      generationRunId: undefined,
      ...(talk.draftStudy === TALK_DRAFT_PENDING
        ? { draftStudy: undefined }
        : {}),
      ...(talk.draftSummary === TALK_DRAFT_PENDING
        ? { draftSummary: undefined }
        : {}),
      ...(talk.detailSuggestions?.status === 'pending'
        ? { detailSuggestions: undefined }
        : {}),
    });

    return null;
  },
  returns: v.null(),
});

/**
 * Destroy a talk (permanently delete from database with cleanup of related records).
 */
export const destroyTalk = mutation({
  args: {
    talkId: v.id('talks'),
  },
  handler: async (ctx, args) => {
    const { talkId } = args;

    await requireAdmin(ctx);

    await getOrThrow(ctx, {
      id: talkId,
      table: 'talks',
    });

    await deleteTalkWithRelations(ctx, talkId);

    return null;
  },
  returns: v.null(),
});

/**
 * Upsert a private talk transcript.
 */
export const upsertTalkTranscript = internalMutation({
  args: talkTranscriptFields,
  handler: async (ctx, args) => {
    await getOrThrow(ctx, {
      id: args.talkId,
      table: 'talks',
    });

    const existing = await ctx.db
      .query('talkTranscripts')
      .withIndex('by_talkId', (q) => q.eq('talkId', args.talkId))
      .unique();

    if (existing) {
      await ctx.db.replace(existing._id, args);

      return existing._id;
    }

    return await insertTalkTranscript(ctx, { fields: args });
  },
  returns: v.id('talkTranscripts'),
});

function hasManuallyEditedTalkSummary(talk: Doc<'talks'>) {
  return talk.summaryManuallyEditedAt !== undefined;
}

function getTalkSummaryPatch(talk: Doc<'talks'>, summary: string) {
  const editedAt = Date.now();

  return {
    draftSummary: undefined,
    summary,
    summaryGeneratedAt: talk.summaryGeneratedAt ?? editedAt,
    summaryGenerator: talk.summaryGenerator ?? 'manual',
    summaryManuallyEditedAt: editedAt,
  };
}

/**
 * Publish a generated talk summary. Never overwrites a manually edited summary.
 */
export const updateGeneratedTalkSummary = internalMutation({
  args: {
    generationRunId: v.optional(v.string()),
    generator: v.string(),
    summary: v.string(),
    talkId: v.id('talks'),
  },
  handler: async (ctx, args) => {
    const talk = await getOrThrow(ctx, {
      id: args.talkId,
      table: 'talks',
    });

    if (isStaleGenerationRun(talk, args.generationRunId)) {
      return args.talkId;
    }

    if (hasManuallyEditedTalkSummary(talk)) {
      throwConvexError(409, 'Summary already edited');
    }

    await ctx.db.patch(args.talkId, {
      draftSummary: undefined,
      summary: args.summary,
      summaryGeneratedAt: Date.now(),
      summaryGenerator: args.generator,
    });

    return args.talkId;
  },
  returns: v.id('talks'),
});

function withoutSuggestionPart(
  suggestions: TalkDetailSuggestions,
  part: 'format' | 'scripture' | 'title' | Id<'topics'>
): TalkDetailSuggestions {
  if (part === 'format' || part === 'scripture' || part === 'title') {
    return { ...suggestions, [part]: undefined };
  }

  return {
    ...suggestions,
    topicIds: suggestions.topicIds?.filter((id) => id !== part),
  };
}

/** Remove one suggestion part; the rest stay for the editor. */
export const dismissTalkDetailSuggestion = mutation({
  args: {
    part: v.union(
      v.literal('format'),
      v.literal('scripture'),
      v.literal('title'),
      v.id('topics')
    ),
    talkId: v.id('talks'),
  },
  handler: async (ctx, { part, talkId }) => {
    await requireAdmin(ctx);

    const talk = await getOrThrow(ctx, {
      id: talkId,
      table: 'talks',
    });
    const suggestions = talk.detailSuggestions;

    if (!suggestions) {
      return null;
    }

    await ctx.db.patch(talkId, {
      detailSuggestions: withoutSuggestionPart(suggestions, part),
    });

    return null;
  },
  returns: v.null(),
});

/** Returns false, writing nothing, when the run that sent it was canceled or replaced. */
export const updateTalkDetailSuggestions = internalMutation({
  args: {
    generationRunId: v.optional(v.string()),
    talkId: v.id('talks'),
    value: talkDetailSuggestions,
  },
  handler: async (ctx, { generationRunId, talkId, value }) => {
    const talk = await getOrThrow(ctx, {
      id: talkId,
      table: 'talks',
    });

    if (isStaleGenerationRun(talk, generationRunId)) {
      return false;
    }

    await ctx.db.patch(talkId, { detailSuggestions: value });

    return true;
  },
  returns: v.boolean(),
});

export const updateTalkSummary = mutation({
  args: {
    summary: v.string(),
    talkId: v.id('talks'),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const talk = await getOrThrow(ctx, {
      id: args.talkId,
      table: 'talks',
    });

    await ctx.db.patch(args.talkId, getTalkSummaryPatch(talk, args.summary));
    await clearTalkDraftStep(ctx, {
      step: 'summary',
      talkId: args.talkId,
    });

    return args.talkId;
  },
  returns: v.id('talks'),
});

export const updateTalkTranscript = mutation({
  args: {
    talkId: v.id('talks'),
    text: v.string(),
  },
  handler: async (ctx, { talkId, text }) => {
    await requireAdmin(ctx);

    const trimmed = text.trim();

    if (!trimmed) {
      throwValidationError('Transcript cannot be empty', 'text');
    }

    const transcript =
      (await getOneFrom(ctx.db, 'talkTranscripts', 'by_talkId', talkId)) ??
      throwNotFound('Transcript not found', {
        resource: 'talkTranscript',
        resourceId: talkId,
      });

    await ctx.db.patch(transcript._id, {
      text: trimmed,
    });

    return transcript._id;
  },
  returns: v.id('talkTranscripts'),
});

export const createTalkTranscriptFetch = mutation({
  args: {
    confirmCost: v.optional(v.boolean()),
    confirmRefetch: v.optional(v.boolean()),
    talkId: v.id('talks'),
  },
  handler: async (
    ctx,
    { confirmCost = false, confirmRefetch = false, talkId }
  ) => {
    await requireAdmin(ctx);

    const talk = await getOrThrow(ctx, {
      id: talkId,
      table: 'talks',
    });
    const existingTranscript = await getOneFrom(
      ctx.db,
      'talkTranscripts',
      'by_talkId',
      talkId
    );

    if (existingTranscript && !confirmRefetch) {
      throwValidationError(
        'This talk already has a transcript. Confirm to fetch it again.'
      );
    }

    if (await loadPendingTalkTranscriptFetch(ctx, { talkId })) {
      throwValidationError(TRANSCRIPT_PROCESSING_MESSAGE);
    }

    if (confirmCost) {
      const latest = await loadLatestTalkTranscriptFetch(ctx, { talkId });

      if (
        latest?.status !== 'failed' ||
        latest.errorCode !== 'NEEDS_CONFIRMATION'
      ) {
        throwValidationError(
          'This transcript is not waiting for cost confirmation.'
        );
      }
    }

    const { continueDraft, runId } = await createPendingTalkTranscriptFetch(
      ctx,
      { talkId }
    );
    const draftsAfter = confirmCost && continueDraft;
    const generationRunId = draftsAfter
      ? (talk.generationRunId ??
        (await createTalkGenerationRunId(ctx, { talkId })))
      : undefined;

    await ctx.scheduler.runAfter(0, internal.talks.fetchTalkTranscript, {
      ...(confirmCost ? { confirm: true, continueDraft } : {}),
      ...(generationRunId ? { generationRunId } : {}),
      mediaUrl: talk.mediaUrl,
      runId,
      talkId,
    });

    return runId;
  },
  returns: v.id('talkTranscriptFetches'),
});

export const completeTalkTranscriptFetch = internalMutation({
  args: {
    cost: v.optional(talkTranscriptFetchCost),
    errorCode: v.optional(talkTranscriptFetchErrorCode),
    keepExistingTranscript: v.optional(v.boolean()),
    message: v.optional(v.string()),
    retryAfter: v.optional(v.number()),
    runId: v.id('talkTranscriptFetches'),
    sourceDescription: v.optional(v.string()),
    sourceTitle: v.optional(v.string()),
    status: v.union(v.literal('failed'), v.literal('success')),
    talkId: v.id('talks'),
    text: v.optional(v.string()),
  },
  // fallow-ignore-next-line complexity
  handler: async (ctx, args) => {
    const run = await ctx.db.get(args.runId);

    if (!run || run.status !== 'pending') {
      return null;
    }

    await ctx.db.patch(args.runId, {
      checkedAt: Date.now(),
      cost: args.cost,
      errorCode: args.errorCode,
      message: args.message,
      retryAfter: args.retryAfter,
      status: args.status,
    });

    if (args.status === 'success' && args.text) {
      const fetches = await ctx.db
        .query('talkTranscriptFetches')
        .withIndex('by_talkId', (q) => q.eq('talkId', args.talkId))
        .collect();
      const hasNewerSuccess = fetches.some(
        (row) =>
          row._id !== args.runId &&
          row.status === 'success' &&
          row._creationTime > run._creationTime
      );

      if (hasNewerSuccess) {
        return null;
      }

      const existing = await ctx.db
        .query('talkTranscripts')
        .withIndex('by_talkId', (q) => q.eq('talkId', args.talkId))
        .unique();

      if (existing?.text?.trim() && args.keepExistingTranscript) {
        return null;
      }

      const fields = {
        fetchedAt: Date.now(),
        source: 'youtube_captions' as const,
        sourceDescription: args.sourceDescription,
        sourceTitle: args.sourceTitle,
        status: 'done' as const,
        talkId: args.talkId,
        text: args.text,
      };

      if (existing) {
        await ctx.db.replace(existing._id, fields);
        return null;
      }

      await insertTalkTranscript(ctx, { fields });
    }

    return null;
  },
  returns: v.null(),
});

const LEGACY_STATUS_BATCH_SIZE = 50;

const migrationCounts = v.object({
  deleted: v.number(),
  drafted: v.number(),
});

async function migrateLegacyStatusBatch(
  ctx: MutationCtx,
  { table }: { table: 'clips' | 'talks' }
) {
  const archived = await ctx.db
    .query(table)
    .withIndex('by_status_and_publishedAt', (q) => q.eq('status', 'archived'))
    .take(LEGACY_STATUS_BATCH_SIZE);

  for (const row of archived) {
    // oxlint-disable-next-line no-await-in-loop -- each delete cleans up its own related rows
    await (table === 'talks'
      ? deleteTalkWithRelations(ctx, row._id as Id<'talks'>)
      : deleteClipWithRelations(ctx, row._id as Id<'clips'>));
  }

  const [backlog, approved] = await Promise.all(
    (['backlog', 'approved'] as const).map((status) =>
      ctx.db
        .query(table)
        .withIndex('by_status_and_publishedAt', (q) => q.eq('status', status))
        .take(LEGACY_STATUS_BATCH_SIZE)
    )
  );
  const drafts = [...(backlog ?? []), ...(approved ?? [])];

  await Promise.all(
    drafts.map((row) => ctx.db.patch(row._id, { status: 'draft' }))
  );

  return {
    counts: { deleted: archived.length, drafted: drafts.length },
    hasMore:
      archived.length === LEGACY_STATUS_BATCH_SIZE ||
      backlog?.length === LEGACY_STATUS_BATCH_SIZE ||
      approved?.length === LEGACY_STATUS_BATCH_SIZE,
  };
}

/**
 * One-off: delete archived talks and clips and turn backlog and approved ones
 * into drafts, in batches that reschedule until none are left. Run on
 * production before the schema drops the legacy statuses.
 */
export const migrateLegacyContentStatus = internalMutation({
  args: {},
  handler: async (ctx) => {
    const clips = await migrateLegacyStatusBatch(ctx, { table: 'clips' });
    const talks = await migrateLegacyStatusBatch(ctx, { table: 'talks' });
    const hasMore = clips.hasMore || talks.hasMore;

    if (hasMore) {
      await ctx.scheduler.runAfter(
        0,
        internal.talks.migrateLegacyContentStatus,
        {}
      );
    }

    return { clips: clips.counts, hasMore, talks: talks.counts };
  },
  returns: v.object({
    clips: migrationCounts,
    hasMore: v.boolean(),
    talks: migrationCounts,
  }),
});

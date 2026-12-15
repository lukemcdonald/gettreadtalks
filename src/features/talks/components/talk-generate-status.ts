import { NO_TRANSCRIPT_SOURCE_MESSAGE } from '@/convex/model/talks/summary/prompt';
import { TALK_DRAFT_PENDING } from '@/convex/model/talks/validators';
import {
  formatTranscriptFetchFailure,
  hasTalkTranscriptSource,
  isTranscriptFetchAwaitingConfirmation,
  isTranscriptSourceUnsupported,
} from '@/features/talks/utils';

const TALK_SERVICE_OFF_TEXT = new Set([
  'Study service is not configured.',
  'Summary service is not configured.',
]);

const TALK_DRAFT_STATUS_TEXT = new Set([
  ...TALK_SERVICE_OFF_TEXT,
  'Study service returned an error.',
  'Summary service returned an error.',
  'This study has already been reviewed.',
  'This summary has already been edited.',
  NO_TRANSCRIPT_SOURCE_MESSAGE,
  TALK_DRAFT_PENDING,
]);

export const TALK_CREATE_DRAFT_HINT =
  'After you create this talk, we will fetch the transcript and draft a summary and study.';

export const TALK_GENERATION_STAGE_LABEL = {
  draft: 'Draft',
  failed: 'Failed',
  fetching: 'Fetching',
  generating: 'Generating',
  missing: 'None',
  off: 'Off',
  ready: 'Ready',
  saved: 'Saved',
  unavailable: 'Unavailable',
  waiting: 'Waiting',
} as const;

export type TalkGenerationStageKind = keyof typeof TALK_GENERATION_STAGE_LABEL;

export interface TalkGenerationStage {
  kind: TalkGenerationStageKind;
  message?: string;
}

export interface TalkGenerationStatus {
  details: TalkGenerationStage;
  study: TalkGenerationStage;
  summary: TalkGenerationStage;
  transcript: TalkGenerationStage;
}

function isTalkDraftStatus(value: string | null | undefined) {
  return (
    value !== undefined && value !== null && TALK_DRAFT_STATUS_TEXT.has(value)
  );
}

function isTalkServiceOff(draft: string | null | undefined) {
  return TALK_SERVICE_OFF_TEXT.has(draft ?? '');
}

export function formatTalkCreateGenerationHint(mediaUrl: string) {
  const trimmed = mediaUrl.trim();

  if (!trimmed) {
    return null;
  }

  if (hasTalkTranscriptSource(trimmed)) {
    return TALK_CREATE_DRAFT_HINT;
  }

  return NO_TRANSCRIPT_SOURCE_MESSAGE;
}

export function getTalkSummaryEditorValue(
  talk: {
    draftSummary?: string;
    summary?: string;
  } | null
) {
  if (!talk) {
    return '';
  }

  if (talk.draftSummary && !isTalkDraftStatus(talk.draftSummary)) {
    return talk.draftSummary;
  }

  return talk.summary ?? '';
}

export function shouldOpenTalkStudyPreview({
  hadBody,
  hasBody,
  isDirty,
}: {
  hadBody: boolean;
  hasBody: boolean;
  isDirty: boolean;
}) {
  return !hadBody && hasBody && !isDirty;
}

function getTalkDraftStep(draft: string | null | undefined) {
  if (!draft) {
    return { kind: 'none' } as const;
  }

  if (draft === TALK_DRAFT_PENDING) {
    return { kind: 'generating' } as const;
  }

  if (isTalkServiceOff(draft)) {
    return { kind: 'off', message: draft } as const;
  }

  if (isTalkDraftStatus(draft)) {
    return { kind: 'failed', message: draft } as const;
  }

  return { kind: 'draft' } as const;
}

type TranscriptFetchStageInput = Parameters<
  typeof formatTranscriptFetchFailure
>[0] & { status?: string };

const TRANSCRIPT_CONFIRM_HINT = 'Confirm the cost to generate a transcript.';

function formatTranscriptConfirmMessage(
  fetch: TranscriptFetchStageInput | null
) {
  const detail = formatTranscriptFetchFailure(fetch ?? {});

  return detail
    ? `${TRANSCRIPT_CONFIRM_HINT} ${detail}`
    : TRANSCRIPT_CONFIRM_HINT;
}

// fallow-ignore-next-line complexity
function getTranscriptStage({
  fetch,
  hasSource,
  hasTranscript,
}: {
  fetch: TranscriptFetchStageInput | null;
  hasSource: boolean;
  hasTranscript: boolean;
}): TalkGenerationStage {
  if (hasTranscript || fetch?.status === 'success') {
    return { kind: 'ready' };
  }

  if (fetch?.status === 'pending') {
    return { kind: 'fetching' };
  }

  if (isTranscriptFetchAwaitingConfirmation(fetch)) {
    return { kind: 'waiting', message: formatTranscriptConfirmMessage(fetch) };
  }

  if (fetch?.status === 'failed' && isTranscriptSourceUnsupported(fetch)) {
    return { kind: 'unavailable', message: fetch.message };
  }

  if (fetch?.status === 'failed') {
    return {
      kind: 'failed',
      message: formatTranscriptFetchFailure(fetch) ?? undefined,
    };
  }

  if (!hasSource) {
    return { kind: 'unavailable' };
  }

  return { kind: 'missing' };
}

function getSummaryStage({
  draft,
  hasSaved,
  hasSource,
}: {
  draft: ReturnType<typeof getTalkDraftStep>;
  hasSaved: boolean;
  hasSource: boolean;
}): TalkGenerationStage {
  if (draft.kind === 'generating') {
    return { kind: 'generating' };
  }

  if (hasSaved) {
    return { kind: 'saved' };
  }

  if (draft.kind === 'draft') {
    return { kind: 'draft' };
  }

  if (draft.kind === 'off' || draft.kind === 'failed') {
    return { kind: draft.kind, message: draft.message };
  }

  if (!hasSource) {
    return { kind: 'unavailable' };
  }

  return { kind: 'missing' };
}

function getStudyStage({
  draft,
  hasBody,
  hasSource,
  isSummaryGenerating,
}: {
  draft: ReturnType<typeof getTalkDraftStep>;
  hasBody: boolean;
  hasSource: boolean;
  isSummaryGenerating: boolean;
}): TalkGenerationStage {
  if (draft.kind === 'generating') {
    return { kind: 'generating' };
  }

  if (hasBody) {
    return { kind: 'draft' };
  }

  if (draft.kind === 'off' || draft.kind === 'failed') {
    return { kind: draft.kind, message: draft.message };
  }

  if (isSummaryGenerating) {
    return { kind: 'waiting' };
  }

  if (!hasSource) {
    return { kind: 'unavailable' };
  }

  return { kind: 'missing' };
}

function getDetailsStage(
  suggestions: { message?: string; status: string } | undefined
): TalkGenerationStage {
  switch (suggestions?.status) {
    case 'pending': {
      return { kind: 'generating' };
    }
    case 'ready': {
      return { kind: 'ready' };
    }
    case 'failed': {
      return { kind: 'failed', message: suggestions.message };
    }
    default: {
      return { kind: 'missing' };
    }
  }
}

export function getTalkGenerationStatus({
  detailSuggestions,
  draftStudy,
  draftSummary,
  fetch,
  hasTranscript,
  mediaUrl,
  study,
  summary,
}: {
  detailSuggestions?: { message?: string; status: string };
  draftStudy?: string;
  draftSummary?: string;
  fetch: TranscriptFetchStageInput | null;
  hasTranscript: boolean;
  mediaUrl: string;
  study: { hasBody: boolean } | null;
  summary?: string;
}): TalkGenerationStatus {
  // A saved transcript is enough to generate, whatever the media URL.
  const hasSource =
    hasTranscript ||
    (hasTalkTranscriptSource(mediaUrl) &&
      !isTranscriptSourceUnsupported(fetch));
  const summaryDraft = getTalkDraftStep(draftSummary);
  const studyDraft = getTalkDraftStep(draftStudy);
  const transcript = getTranscriptStage({
    fetch,
    hasSource,
    hasTranscript,
  });

  return {
    details: getDetailsStage(detailSuggestions),
    study: getStudyStage({
      draft: studyDraft,
      hasBody: Boolean(study?.hasBody),
      hasSource,
      isSummaryGenerating: summaryDraft.kind === 'generating',
    }),
    summary: getSummaryStage({
      draft: summaryDraft,
      hasSaved: Boolean(summary?.trim()),
      hasSource,
    }),
    transcript,
  };
}

export type TalkNextStep =
  | { action: 'confirm-cost' | 'retry-transcript'; step: 'transcript' }
  | { action: 'review'; step: 'study' | 'summary' };

/**
 * The one pipeline step that needs the admin next, or `null` when nothing is
 * left to do. First match wins.
 */
export function getTalkNextStep({
  canRetryTranscript,
  isStudyReviewed,
  stages,
}: {
  canRetryTranscript: boolean;
  isStudyReviewed: boolean;
  stages: TalkGenerationStatus;
}): TalkNextStep | null {
  const { study, summary, transcript } = stages;

  if (transcript.kind === 'waiting') {
    return { action: 'confirm-cost', step: 'transcript' };
  }

  if (transcript.kind === 'failed' && canRetryTranscript) {
    return { action: 'retry-transcript', step: 'transcript' };
  }

  if (summary.kind === 'draft') {
    return { action: 'review', step: 'summary' };
  }

  // A generated study stays a step until someone opens or edits it; it goes live with the talk.
  if (study.kind === 'draft' && !isStudyReviewed) {
    return { action: 'review', step: 'study' };
  }

  return null;
}

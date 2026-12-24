import { hasTalkTranscriptSource } from '../../lib/videoUrl';
import { NO_TRANSCRIPT_SOURCE_MESSAGE } from './summary/prompt';
import { TALK_DRAFT_PENDING } from './validators';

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

export type TalkGenerationStageKind =
  | 'draft'
  | 'failed'
  | 'fetching'
  | 'generating'
  | 'missing'
  | 'off'
  | 'ready'
  | 'saved'
  | 'unavailable'
  | 'waiting';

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

interface TranscriptFetchStageInput {
  errorCode?: string;
  message?: string;
  status?: string;
}

/** The transcripts service rejected the URL; retrying the same URL will not help. */
export function isTranscriptSourceUnsupported(
  fetch: Pick<TranscriptFetchStageInput, 'errorCode' | 'status'> | null
) {
  return fetch?.status === 'failed' && fetch.errorCode === 'UNSUPPORTED_URL';
}

export function isTranscriptFetchAwaitingConfirmation(
  fetch: Pick<TranscriptFetchStageInput, 'errorCode' | 'status'> | null
) {
  return fetch?.status === 'failed' && fetch.errorCode === 'NEEDS_CONFIRMATION';
}

export function isTalkDraftStatus(value: string | null | undefined) {
  return (
    value !== undefined && value !== null && TALK_DRAFT_STATUS_TEXT.has(value)
  );
}

function isTalkServiceOff(draft: string | null | undefined) {
  return TALK_SERVICE_OFF_TEXT.has(draft ?? '');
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

const TRANSCRIPT_CONFIRM_HINT = 'Confirm the cost to generate a transcript.';

function formatTranscriptConfirmMessage(message: string | undefined) {
  return message
    ? `${TRANSCRIPT_CONFIRM_HINT} ${message}`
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
    return {
      kind: 'waiting',
      message: formatTranscriptConfirmMessage(fetch?.message),
    };
  }

  if (fetch?.status === 'failed' && isTranscriptSourceUnsupported(fetch)) {
    return { kind: 'unavailable', message: fetch.message };
  }

  if (fetch?.status === 'failed') {
    return { kind: 'failed', message: fetch.message };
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

  // The study has no status of its own; it goes live with the talk.
  if (hasBody) {
    return { kind: 'saved' };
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

/** Where each background step stands, from the markers stored on the talk. */
export function getTalkGenerationStages({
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

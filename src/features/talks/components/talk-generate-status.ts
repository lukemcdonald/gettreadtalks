import type {
  TalkGenerationStageKind,
  TalkGenerationStatus,
} from '@/convex/model/talks/generationStatus';

import {
  getTalkGenerationStages,
  isTalkDraftStatus,
} from '@/convex/model/talks/generationStatus';
import { formatTranscriptFetchFailure } from '@/features/talks/utils';

export type {
  TalkGenerationStage,
  TalkGenerationStageKind,
  TalkGenerationStatus,
} from '@/convex/model/talks/generationStatus';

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
} as const satisfies Record<TalkGenerationStageKind, string>;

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

/** The shared stages, with transcript cost and retry times in the viewer's time zone. */
export function getTalkGenerationStatus({
  fetch,
  ...delegated
}: Omit<Parameters<typeof getTalkGenerationStages>[0], 'fetch'> & {
  fetch:
    | (Parameters<typeof formatTranscriptFetchFailure>[0] & {
        status?: string;
      })
    | null;
}): TalkGenerationStatus {
  return getTalkGenerationStages({
    ...delegated,
    fetch: fetch && {
      ...fetch,
      message: formatTranscriptFetchFailure(fetch) ?? undefined,
    },
  });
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
  if (study.kind === 'saved' && !isStudyReviewed) {
    return { action: 'review', step: 'study' };
  }

  return null;
}

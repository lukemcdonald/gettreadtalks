import type {
  TalkGenerationStageKind,
  TalkGenerationStatus,
} from '@/convex/model/talks/generation/status';

import { getTalkGenerationStatus } from '@/convex/model/talks/generation/status';
import { formatTranscriptFetchFailure } from '@/features/talks/utils';

export const TALK_GENERATION_STAGE_LABEL = {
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
export function getTalkGenerationStatusForViewer({
  fetch,
  ...delegated
}: Omit<Parameters<typeof getTalkGenerationStatus>[0], 'fetch'> & {
  fetch:
    | (Parameters<typeof formatTranscriptFetchFailure>[0] & {
        status?: string;
      })
    | null;
}): TalkGenerationStatus {
  return getTalkGenerationStatus({
    ...delegated,
    fetch: fetch && {
      ...fetch,
      message: formatTranscriptFetchFailure(fetch) ?? undefined,
    },
  });
}

export type TalkNextStep =
  | { action: 'confirm-cost' | 'retry-transcript'; step: 'transcript' }
  | { action: 'review'; step: 'study' };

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
  const { study, transcript } = stages;

  if (transcript.kind === 'waiting') {
    return { action: 'confirm-cost', step: 'transcript' };
  }

  if (transcript.kind === 'failed' && canRetryTranscript) {
    return { action: 'retry-transcript', step: 'transcript' };
  }

  // A generated study stays a step until someone opens or edits it; it goes live with the talk.
  if (study.kind === 'saved' && !isStudyReviewed) {
    return { action: 'review', step: 'study' };
  }

  return null;
}

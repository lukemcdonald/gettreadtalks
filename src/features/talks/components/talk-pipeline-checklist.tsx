'use client';

import type {
  TalkGenerationStage,
  TalkGenerationStageKind,
  TalkGenerationStatus,
  TalkNextStep,
} from '@/features/talks/components/talk-generate-status';
import type { TalkId } from '@/features/talks/types';
import type { EditTalkTab } from '@/features/talks/utils';

import { useQuery } from 'convex/react';
import { InfoIcon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui';
import { api } from '@/convex/_generated/api';
import {
  TALK_GENERATION_STAGE_LABEL,
  getTalkGenerationStatus,
  getTalkNextStep,
} from '@/features/talks/components/talk-generate-status';
import { useTalkTranscriptFetchActions } from '@/features/talks/components/use-talk-transcript-fetch-actions';
import { formatErrorMessage } from '@/services/errors';
import { cn } from '@/utils';

type PipelineStep = keyof TalkGenerationStatus;

const PIPELINE_STEPS = [
  'transcript',
  'summary',
  'study',
] as const satisfies readonly PipelineStep[];

const STEP_LABEL = {
  study: 'Study',
  summary: 'Summary',
  transcript: 'Transcript',
} as const satisfies Record<PipelineStep, string>;

export const NEXT_STEP_ACTION_LABEL = {
  'confirm-cost': 'Confirm cost',
  'publish-study': 'Publish study',
  'retry-transcript': 'Retry',
  review: 'Review',
} as const satisfies Record<TalkNextStep['action'], string>;

const REVIEW_TAB = {
  study: 'study',
  summary: 'content',
} as const satisfies Record<'study' | 'summary', EditTalkTab>;

const STAGE_DOT_CLASS = {
  draft: 'bg-amber-500',
  failed: 'bg-destructive',
  fetching: 'bg-sky-500 motion-safe:animate-pulse',
  generating: 'bg-sky-500 motion-safe:animate-pulse',
  missing: 'bg-muted-foreground/64',
  off: 'bg-muted-foreground/64',
  published: 'bg-emerald-500',
  ready: 'bg-emerald-500',
  saved: 'bg-emerald-500',
  unavailable: 'bg-muted-foreground/64',
  waiting: 'bg-amber-500',
} as const satisfies Record<TalkGenerationStageKind, string>;

/** Stages whose reason needs the admin, so it shows under the main button. */
const ALERT_STAGE_KINDS = new Set<TalkGenerationStageKind>([
  'failed',
  'waiting',
]);

export type TalkPipeline = ReturnType<typeof useTalkPipeline>;

/**
 * The talk's transcript, summary and study progress, live from Convex, with
 * the one step that needs the admin next. `null` until the queries load.
 */
export function useTalkPipeline({
  hasValidationErrors,
  isStudyReviewed,
  onPublishStudy,
  onShowTab,
  talkId,
}: {
  hasValidationErrors: boolean;
  isStudyReviewed: boolean;
  onPublishStudy: () => void;
  onShowTab: (tab: EditTalkTab) => void;
  talkId: TalkId;
}) {
  const talk = useQuery(api.talks.getTalk, { id: talkId });
  const transcript = useQuery(api.talks.getTalkTranscript, { talkId });
  const study = useQuery(api.talkFeatures.getTalkFeatureProgress, {
    kind: 'study',
    talkId,
  });
  const transcriptFetch = useTalkTranscriptFetchActions(talkId);

  if (
    !(transcriptFetch.isLoaded && talk) ||
    study === undefined ||
    transcript === undefined
  ) {
    return null;
  }

  const hasTranscript = Boolean(transcript);
  const stages = getTalkGenerationStatus({
    draftStudy: talk.draftStudy,
    draftSummary: talk.draftSummary,
    fetch: transcriptFetch.fetch,
    hasTranscript,
    mediaUrl: talk.mediaUrl,
    study,
    summary: talk.summary,
  });
  const nextStep = getTalkNextStep({
    canRetryTranscript: transcriptFetch.canFetch,
    hasValidationErrors,
    isPublished: talk.status === 'published',
    isStudyReviewed,
    stages,
  });
  const alerts = PIPELINE_STEPS.flatMap((step) => {
    const { kind, message } = stages[step];

    return message && ALERT_STAGE_KINDS.has(kind)
      ? [{ isError: kind === 'failed', message }]
      : [];
  });

  if (transcriptFetch.error) {
    alerts.push({
      isError: true,
      message: formatErrorMessage(transcriptFetch.error),
    });
  }

  function handleNextStep() {
    switch (nextStep?.action) {
      case 'confirm-cost': {
        transcriptFetch.confirmCost(hasTranscript);
        break;
      }
      case 'publish-study': {
        onPublishStudy();
        break;
      }
      case 'retry-transcript': {
        transcriptFetch.startFetch();
        break;
      }
      case 'review': {
        onShowTab(REVIEW_TAB[nextStep.step]);
        break;
      }
      default: {
        break;
      }
    }
  }

  return {
    alerts,
    isNextStepDisabled:
      nextStep?.action === 'confirm-cost' && !transcriptFetch.canFetch,
    nextStep,
    handleNextStep,
    stages,
  };
}

function TalkStageDot({
  className,
  stage,
}: {
  className?: string;
  stage: TalkGenerationStage;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'size-2 shrink-0 rounded-full',
        STAGE_DOT_CLASS[stage.kind],
        className
      )}
    />
  );
}

/** A row's reason sits behind a disclosure when no action can clear it. */
function StageReason({
  label,
  message,
  word,
}: {
  label: string;
  message: string;
  word: string;
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button
        aria-expanded={isOpen}
        aria-label={`Why is ${label} ${word.toLowerCase()}?`}
        className="-my-1"
        onClick={() => {
          setIsOpen((open) => !open);
        }}
        size="icon-xs"
        type="button"
        variant="ghost"
      >
        <InfoIcon aria-hidden />
      </Button>
      {isOpen ? (
        <p className="text-muted-foreground basis-full pl-4">{message}</p>
      ) : null}
    </>
  );
}

function PipelineRow({
  stage,
  step,
}: {
  stage: TalkGenerationStage;
  step: PipelineStep;
}) {
  const hasReason =
    stage.message !== undefined && !ALERT_STAGE_KINDS.has(stage.kind);
  const word = TALK_GENERATION_STAGE_LABEL[stage.kind];

  return (
    <li
      className="flex flex-wrap items-center gap-x-2 gap-y-1"
      data-state={stage.kind}
      data-testid={`talk-pipeline-${step}`}
    >
      <TalkStageDot stage={stage} />
      <span className="text-foreground font-medium">{STEP_LABEL[step]}</span>
      <span className="text-muted-foreground ml-auto">{word}</span>
      {hasReason && stage.message ? (
        <StageReason
          label={STEP_LABEL[step]}
          message={stage.message}
          word={word}
        />
      ) : null}
    </li>
  );
}

/** Transcript, summary and study as one compact row each. */
export function TalkPipelineChecklist({
  stages,
}: {
  stages: TalkGenerationStatus;
}) {
  return (
    <ol
      aria-live="polite"
      className="flex flex-col gap-2 text-sm"
      data-testid="talk-pipeline-checklist"
    >
      {PIPELINE_STEPS.map((step) => (
        <PipelineRow key={step} stage={stages[step]} step={step} />
      ))}
    </ol>
  );
}

export function TalkPipelineDots({ stages }: { stages: TalkGenerationStatus }) {
  return (
    <span className="flex items-center gap-1">
      {PIPELINE_STEPS.map((step) => (
        <TalkStageDot key={step} stage={stages[step]} />
      ))}
    </span>
  );
}

'use client';

import type { api } from '@/convex/_generated/api';
import type {
  TalkGenerationStage,
  TalkGenerationStageKind,
  TalkGenerationStatus,
  TalkNextStep,
} from '@/features/talks/components/talk-generate-status';
import type { useTalkTranscriptFetchActions } from '@/features/talks/components/use-talk-transcript-fetch-actions';
import type { EditTalkTab } from '@/features/talks/utils';
import type { FunctionReturnType } from 'convex/server';

import { ChevronRightIcon, InfoIcon } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui';
import {
  TALK_GENERATION_STAGE_LABEL,
  getTalkGenerationStatus,
  getTalkNextStep,
} from '@/features/talks/components/talk-generate-status';
import { formatErrorMessage } from '@/services/errors';
import { cn } from '@/utils';

type PipelineStep = keyof TalkGenerationStatus;

const PIPELINE_STEPS = [
  'transcript',
  'summary',
  'study',
  'details',
] as const satisfies readonly PipelineStep[];

const STEP_LABEL = {
  details: 'Details',
  study: 'Study',
  summary: 'Summary',
  transcript: 'Transcript',
} as const satisfies Record<PipelineStep, string>;

export const NEXT_STEP_ACTION_LABEL = {
  'confirm-cost': 'Confirm cost',
  'retry-transcript': 'Retry',
  review: 'Review',
} as const satisfies Record<TalkNextStep['action'], string>;

const STEP_TAB = {
  details: 'content',
  study: 'study',
  summary: 'content',
  transcript: 'transcript',
} as const satisfies Record<PipelineStep, EditTalkTab>;

const STAGE_DOT_CLASS = {
  draft: 'bg-amber-500',
  failed: 'bg-destructive',
  fetching: 'bg-sky-500 motion-safe:animate-pulse',
  generating: 'bg-sky-500 motion-safe:animate-pulse',
  missing: 'bg-muted-foreground/64',
  off: 'bg-muted-foreground/64',
  ready: 'bg-emerald-500',
  saved: 'bg-emerald-500',
  unavailable: 'bg-muted-foreground/64',
  waiting: 'bg-amber-500',
} as const satisfies Record<TalkGenerationStageKind, string>;

const RUNNING_STAGE_KINDS = new Set<TalkGenerationStageKind>([
  'fetching',
  'generating',
]);

/** Stages whose reason needs the admin, so it shows under the main button. */
const ALERT_STAGE_KINDS = new Set<TalkGenerationStageKind>([
  'failed',
  'waiting',
]);

export type TalkPipeline = ReturnType<typeof getTalkPipeline>;

export type TalkTranscriptFetchActions = ReturnType<
  typeof useTalkTranscriptFetchActions
>;

/** Start and Cancel for a generation run, with each one's last error. */
export interface TalkGenerationControls {
  cancel: () => void;
  cancelError: Error | null;
  isPending: boolean;
  start: () => void;
  startError: Error | null;
}

/**
 * The talk's transcript, summary, study and details progress from its live
 * data, with the one step that needs the admin next and Generate and Cancel.
 * `null` until the data loads.
 */
export function getTalkPipeline({
  generation,
  isStudyReviewed,
  onShowTab,
  study,
  talk,
  transcript,
  transcriptFetch,
}: {
  generation: TalkGenerationControls;
  isStudyReviewed: boolean;
  onShowTab: (tab: EditTalkTab) => void;
  study:
    | FunctionReturnType<typeof api.talkFeatures.getTalkFeatureProgress>
    | undefined;
  talk: FunctionReturnType<typeof api.talks.getTalk> | undefined;
  transcript:
    | FunctionReturnType<typeof api.talks.getTalkTranscript>
    | undefined;
  transcriptFetch: TalkTranscriptFetchActions;
}) {
  if (
    !(transcriptFetch.isLoaded && talk) ||
    study === undefined ||
    transcript === undefined
  ) {
    return null;
  }

  const hasTranscript = Boolean(transcript);
  const stages = getTalkGenerationStatus({
    detailSuggestions: talk.detailSuggestions,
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
    isStudyReviewed,
    stages,
  });
  const alerts = PIPELINE_STEPS.flatMap((step) => {
    const { kind, message } = stages[step];

    return message && ALERT_STAGE_KINDS.has(kind)
      ? [{ isError: kind === 'failed', message }]
      : [];
  });

  for (const error of [
    transcriptFetch.error,
    generation.startError,
    generation.cancelError,
  ]) {
    if (error) {
      alerts.push({ isError: true, message: formatErrorMessage(error) });
    }
  }

  const isRunning = PIPELINE_STEPS.some((step) =>
    RUNNING_STAGE_KINDS.has(stages[step].kind)
  );

  function handleNextStep() {
    switch (nextStep?.action) {
      case 'confirm-cost': {
        transcriptFetch.confirmCost(hasTranscript);
        break;
      }
      case 'retry-transcript': {
        transcriptFetch.startFetch();
        break;
      }
      case 'review': {
        onShowTab(STEP_TAB[nextStep.step]);
        break;
      }
      default: {
        break;
      }
    }
  }

  return {
    alerts,
    detailSuggestions: talk.detailSuggestions,
    generation: {
      cancel: generation.cancel,
      isPending: generation.isPending,
      isRunning,
      start: generation.start,
    },
    handleNextStep,
    isNextStepDisabled:
      nextStep?.action === 'confirm-cost' && !transcriptFetch.canFetch,
    nextStep,
    stages,
  };
}

function TalkStageDot({ stage }: { stage: TalkGenerationStage }) {
  return (
    <span
      aria-hidden
      className={cn(
        'size-2 shrink-0 rounded-full',
        STAGE_DOT_CLASS[stage.kind]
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
  onShowTab,
  stage,
  step,
}: {
  onShowTab: (tab: EditTalkTab) => void;
  stage: TalkGenerationStage;
  step: PipelineStep;
}) {
  const reason = ALERT_STAGE_KINDS.has(stage.kind) ? undefined : stage.message;
  const word = TALK_GENERATION_STAGE_LABEL[stage.kind];

  return (
    <li
      className="flex flex-wrap items-center gap-x-2 gap-y-1"
      data-state={stage.kind}
      data-testid={`talk-pipeline-${step}`}
    >
      <button
        className="hover:bg-accent focus-visible:ring-ring -mx-1 flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-0.5 text-left outline-none focus-visible:ring-2"
        onClick={() => {
          onShowTab(STEP_TAB[step]);
        }}
        type="button"
      >
        <TalkStageDot stage={stage} />
        <span className="text-foreground font-medium">{STEP_LABEL[step]}</span>
        <span className="text-muted-foreground ml-auto">{word}</span>
        <ChevronRightIcon
          aria-hidden
          className="text-muted-foreground size-4"
        />
      </button>
      {reason ? (
        <StageReason label={STEP_LABEL[step]} message={reason} word={word} />
      ) : null}
    </li>
  );
}

export function TalkPipelineChecklist({
  onShowTab,
  stages,
}: {
  onShowTab: (tab: EditTalkTab) => void;
  stages: TalkGenerationStatus;
}) {
  return (
    <ol
      aria-live="polite"
      className="flex flex-col gap-2 text-sm"
      data-testid="talk-pipeline-checklist"
    >
      {PIPELINE_STEPS.map((step) => (
        <PipelineRow
          key={step}
          onShowTab={onShowTab}
          stage={stages[step]}
          step={step}
        />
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

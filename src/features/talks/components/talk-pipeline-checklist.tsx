'use client';

import type {
  TalkGenerationStage,
  TalkNextStep,
} from '@/features/talks/components/talk-generate-status';
import type { TalkId } from '@/features/talks/types';
import type { EditTalkTab } from '@/features/talks/utils';

import { useAction, useQuery } from 'convex/react';
import { useState } from 'react';

import { Button } from '@/components/ui';
import { api } from '@/convex/_generated/api';
import { updateTalksCacheAction } from '@/features/talks/actions/update-talks-cache';
import {
  TALK_GENERATION_STAGE_LABEL,
  getTalkGenerationStatus,
  getTalkNextStep,
} from '@/features/talks/components/talk-generate-status';
import { useTalkTranscriptFetchActions } from '@/features/talks/components/use-talk-transcript-fetch-actions';
import { cn } from '@/utils';

type ChecklistStep =
  | 'details'
  | 'published'
  | 'study'
  | 'summary'
  | 'transcript';

const STEP_LABEL = {
  details: 'Details',
  published: 'Published',
  study: 'Study',
  summary: 'Summary',
  transcript: 'Transcript',
} as const satisfies Record<ChecklistStep, string>;

const NEXT_STEP_ACTION_LABEL = {
  'confirm-cost': 'Confirm cost',
  publish: 'Publish',
  'publish-study': 'Publish study',
  'retry-generate': 'Generate again',
  'retry-transcript': 'Retry',
  review: 'Review',
} as const satisfies Record<TalkNextStep['action'], string>;

const REVIEW_TAB = {
  study: 'study',
  summary: 'content',
} as const satisfies Record<'study' | 'summary', EditTalkTab>;

interface TalkPipelineChecklistProps {
  details: { hasErrors: boolean; isDirty: boolean };
  isPublishing: boolean;
  isStudyReviewed: boolean;
  onPublish: () => void;
  onShowTab: (tab: EditTalkTab) => void;
  talkId: TalkId;
}

function formatStageText(stage: TalkGenerationStage) {
  const label = TALK_GENERATION_STAGE_LABEL[stage.kind];

  return stage.message ? `${label}. ${stage.message}` : label;
}

function formatDetailsText({
  hasErrors,
  isDirty,
}: TalkPipelineChecklistProps['details']) {
  if (hasErrors) {
    return 'Needs attention';
  }

  return isDirty ? 'Unsaved changes' : 'Saved';
}

function ChecklistRow({
  action,
  state,
  step,
  text,
}: {
  action?: React.ReactNode;
  state: string;
  step: ChecklistStep;
  text: string;
}) {
  return (
    <li
      className={cn(
        'flex flex-col gap-2 rounded-lg px-3 py-2',
        action ? 'bg-accent' : null
      )}
      data-next-step={action ? 'true' : undefined}
      data-state={state}
      data-testid={`talk-pipeline-${step}`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-foreground font-medium">{STEP_LABEL[step]}</span>
        <span className="text-muted-foreground text-right">{text}</span>
      </div>
      {action}
    </li>
  );
}

/**
 * The talk's progress from details to published, live from Convex, with the
 * one action that needs the admin next beside its step.
 */
// fallow-ignore-next-line complexity
export function TalkPipelineChecklist({
  details,
  isPublishing,
  isStudyReviewed,
  onPublish,
  onShowTab,
  talkId,
}: TalkPipelineChecklistProps) {
  const talk = useQuery(api.talks.getTalk, { id: talkId });
  const transcript = useQuery(api.talks.getTalkTranscript, { talkId });
  const study = useQuery(api.talkFeatures.getTalkFeatureProgress, {
    kind: 'study',
    talkId,
  });
  const transcriptFetch = useTalkTranscriptFetchActions(talkId);
  const generateSummary = useAction(api.talks.generateTalkSummary);
  const generateStudy = useAction(api.talkFeatures.generateStudy);
  const [isGenerating, setIsGenerating] = useState(false);

  if (
    !(transcriptFetch.isLoaded && talk) ||
    study === undefined ||
    transcript === undefined
  ) {
    return null;
  }

  const hasTranscript = Boolean(transcript);
  const isPublished = talk.status === 'published';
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
    hasValidationErrors: details.hasErrors,
    isPublished,
    isStudyReviewed,
    stages,
  });

  async function handleGenerate(step: 'study' | 'summary') {
    setIsGenerating(true);

    try {
      await (step === 'summary' ? generateSummary : generateStudy)({ talkId });
      await updateTalksCacheAction();
    } catch {
      // A failed run shows on the step itself through the live draft status.
    }

    setIsGenerating(false);
  }

  // fallow-ignore-next-line complexity
  function handleNextStep(step: TalkNextStep) {
    switch (step.action) {
      case 'confirm-cost': {
        transcriptFetch.confirmCost(hasTranscript);
        break;
      }
      case 'publish':
      case 'publish-study': {
        onPublish();
        break;
      }
      case 'retry-generate': {
        handleGenerate(step.step);
        break;
      }
      case 'retry-transcript': {
        transcriptFetch.startFetch();
        break;
      }
      case 'review': {
        onShowTab(REVIEW_TAB[step.step]);
        break;
      }
      default: {
        break;
      }
    }
  }

  function renderAction(step: ChecklistStep) {
    if (nextStep?.step !== step) {
      return;
    }

    const isPending =
      isGenerating ||
      (nextStep.action.startsWith('publish') ? isPublishing : false);

    return (
      <Button
        className="self-start"
        data-testid="talk-pipeline-action"
        disabled={
          nextStep.action === 'confirm-cost' && !transcriptFetch.canFetch
        }
        loading={isPending}
        onClick={() => {
          handleNextStep(nextStep);
        }}
        size="sm"
        type="button"
      >
        {NEXT_STEP_ACTION_LABEL[nextStep.action]}
      </Button>
    );
  }

  return (
    <section aria-label="Talk progress" className="flex flex-col gap-2">
      <h2 className="text-sm font-medium">Progress</h2>
      <ol
        aria-live="polite"
        className="flex flex-col gap-1 text-sm"
        data-testid="talk-pipeline-checklist"
      >
        <ChecklistRow
          state={details.hasErrors ? 'failed' : 'ready'}
          step="details"
          text={formatDetailsText(details)}
        />
        {(['transcript', 'summary', 'study'] as const).map((step) => (
          <ChecklistRow
            action={renderAction(step)}
            key={step}
            state={stages[step].kind}
            step={step}
            text={formatStageText(stages[step])}
          />
        ))}
        <ChecklistRow
          action={renderAction('published')}
          state={isPublished ? 'published' : 'missing'}
          step="published"
          text={isPublished ? 'Published' : 'Not published'}
        />
      </ol>
    </section>
  );
}

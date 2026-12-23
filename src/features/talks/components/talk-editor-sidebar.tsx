'use client';

import type { EditorSaveState } from '@/components/editor-shell';
import type { TalkMainAction } from '@/features/talks/components/talk-editor-utils';
import type { TalkPipeline } from '@/features/talks/components/talk-pipeline-checklist';
import type { TalkEditorPart } from '@/features/talks/components/use-talk-editor';
import type { Talk } from '@/features/talks/types';
import type { EditTalkTab } from '@/features/talks/utils';
import type { ActionResult } from '@/lib/forms/types';
import type { ReactNode } from 'react';

import { ContentActionsGroup } from '@/components/actions-group';
import { Button } from '@/components/ui';
import {
  NEXT_STEP_ACTION_LABEL,
  TalkPipelineChecklist,
} from '@/features/talks/components/talk-pipeline-checklist';
import { buildAdminListPath } from '@/lib/entities/paths';

const TALK_MAIN_ACTION_LABEL = {
  publish: 'Publish',
  save: 'Save',
} as const satisfies Record<TalkMainAction, string>;

const TALK_EDITOR_PART_LABEL = {
  details: 'Details',
  study: 'Study',
  transcript: 'Transcript',
} as const satisfies Record<TalkEditorPart, string>;

interface TalkEditorAttention {
  actionError: string | null;
  failedPart: TalkEditorPart | null;
  isPublishBlocked: boolean;
  pipeline: TalkPipeline;
  suggestionCount: number;
}

/** True when the box shows anything under the main button. */
export function hasTalkEditorAttention({
  actionError,
  failedPart,
  isPublishBlocked,
  pipeline,
  suggestionCount,
}: TalkEditorAttention) {
  return Boolean(
    isPublishBlocked ||
    suggestionCount ||
    failedPart ||
    actionError ||
    pipeline?.alerts.length ||
    pipeline?.nextStep
  );
}

export function TalkEditorActions({
  generation,
  isGenerateDisabled,
  isPending,
  mainAction,
  onDeleteAction,
  onMainAction,
  onSaveDraft,
  onUnpublish,
  saveState,
  talk,
  testId,
  viewUrl,
}: {
  generation: NonNullable<TalkPipeline>['generation'] | undefined;
  isGenerateDisabled: boolean;
  isPending: boolean;
  mainAction: TalkMainAction;
  onDeleteAction: () => Promise<ActionResult<null>>;
  onMainAction: () => void;
  onSaveDraft: () => void;
  onUnpublish: () => Promise<unknown>;
  saveState: EditorSaveState;
  talk: Pick<Talk, '_id' | 'status' | 'title'>;
  testId: string;
  viewUrl?: string;
}) {
  const isDraft = mainAction === 'publish';
  const isRunning = generation?.isRunning ?? false;

  return (
    <ContentActionsGroup
      additionalActions={[
        {
          disabled: isPending,
          hidden: !isDraft,
          label: 'Save draft',
          onClick: onSaveDraft,
        },
        {
          description: 'Transcript, summary, study and details',
          disabled: isGenerateDisabled || !generation || generation.isPending,
          hidden: isRunning,
          label: 'Generate',
          onClick: () => generation?.start(),
        },
        {
          disabled: generation?.isPending,
          hidden: !isRunning,
          label: 'Cancel generation',
          onClick: () => generation?.cancel(),
        },
      ]}
      className="w-full"
      content={talk}
      contentType="talk"
      listUrl={buildAdminListPath('talks')}
      onDeleteAction={onDeleteAction}
      onUnpublishAction={onUnpublish}
      primaryAction={{
        label: TALK_MAIN_ACTION_LABEL[mainAction],
        loading: isPending,
        onClick: onMainAction,
        saveState,
        testId,
      }}
      viewUrl={viewUrl}
    />
  );
}

function FailedPartNotice({
  onOpen,
  part,
}: {
  onOpen: () => void;
  part: TalkEditorPart;
}) {
  return (
    <div
      className="text-destructive flex items-center justify-between gap-2 text-sm"
      data-testid="editor-save-failed"
      role="alert"
    >
      <span>{TALK_EDITOR_PART_LABEL[part]} not saved</span>
      <Button onClick={onOpen} size="sm" type="button" variant="outline">
        Show
      </Button>
    </div>
  );
}

function NextStepButton({ pipeline }: { pipeline: NonNullable<TalkPipeline> }) {
  const { nextStep } = pipeline;

  if (!nextStep) {
    return null;
  }

  return (
    <Button
      className="self-start"
      data-testid="talk-pipeline-action"
      disabled={pipeline.isNextStepDisabled}
      onClick={pipeline.handleNextStep}
      size="sm"
      type="button"
      variant="outline"
    >
      {NEXT_STEP_ACTION_LABEL[nextStep.action]}
    </Button>
  );
}

export function TalkProgressSection({
  onShowTab,
  pipeline,
}: {
  onShowTab: (tab: EditTalkTab) => void;
  pipeline: TalkPipeline;
}) {
  return (
    <section aria-label="Talk progress" className="flex flex-col gap-3">
      <h2 className="text-sm font-medium">Progress</h2>
      {pipeline ? (
        <TalkPipelineChecklist onShowTab={onShowTab} stages={pipeline.stages} />
      ) : null}
    </section>
  );
}

export function TalkEditorSidebar({
  actionError,
  actions,
  children,
  failedPart,
  isPublished,
  isPublishBlocked,
  onReviewSuggestions,
  onShowFailedPart,
  pipeline,
  suggestionCount,
}: TalkEditorAttention & {
  actions: ReactNode;
  children: ReactNode;
  isPublished: boolean;
  onReviewSuggestions: () => void;
  onShowFailedPart: () => void;
}) {
  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-2">
        {actions}
        <p className="text-muted-foreground text-sm">
          {isPublished
            ? 'Live. Saving updates the site right away.'
            : 'Not on the site until you publish.'}
        </p>
      </div>
      <div className="flex flex-col gap-2 text-sm empty:hidden">
        {isPublishBlocked ? (
          <p
            className="text-muted-foreground"
            data-testid="editor-publish-reason"
          >
            Fix the highlighted details to publish.
          </p>
        ) : null}
        {failedPart ? (
          <FailedPartNotice onOpen={onShowFailedPart} part={failedPart} />
        ) : null}
        {actionError ? (
          <p className="text-destructive" role="alert">
            {actionError}
          </p>
        ) : null}
        {pipeline?.alerts.map(({ isError, message }) => (
          <p
            className={isError ? 'text-destructive' : 'text-muted-foreground'}
            key={message}
            role={isError ? 'alert' : undefined}
          >
            {message}
          </p>
        ))}
        {pipeline ? <NextStepButton pipeline={pipeline} /> : null}
        {suggestionCount > 0 ? (
          <Button
            className="self-start"
            data-testid="talk-review-suggestions"
            onClick={onReviewSuggestions}
            size="sm"
            type="button"
            variant="outline"
          >
            Review suggestions ({suggestionCount})
          </Button>
        ) : null}
      </div>
      <div className="border-t pt-4">{children}</div>
    </div>
  );
}

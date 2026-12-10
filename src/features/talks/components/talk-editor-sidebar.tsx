'use client';

import type { EditorSaveState } from '@/components/editor-shell';
import type { SuggestTalkDetails } from '@/features/talks/components/suggest-talk-details-button';
import type { TalkMainAction } from '@/features/talks/components/talk-editor-utils';
import type { TalkPipeline } from '@/features/talks/components/talk-pipeline-checklist';
import type { TalkEditorPart } from '@/features/talks/components/use-talk-editor';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { Control } from 'react-hook-form';

import { EditorSaveIndicator } from '@/components/editor-shell';
import { Button, SelectField } from '@/components/ui';
import { SuggestTalkDetailsButton } from '@/features/talks/components/suggest-talk-details-button';
import {
  NEXT_STEP_ACTION_LABEL,
  TalkPipelineChecklist,
} from '@/features/talks/components/talk-pipeline-checklist';

const STATUS_OPTIONS = [
  { label: 'Backlog', value: 'backlog' },
  { label: 'Approved', value: 'approved' },
  { label: 'Published', value: 'published' },
  { label: 'Archived', value: 'archived' },
];

export const TALK_MAIN_ACTION_LABEL = {
  publish: 'Publish',
  save: 'Save',
  unpublish: 'Unpublish',
} as const satisfies Record<TalkMainAction, string>;

const TALK_EDITOR_PART_LABEL = {
  details: 'Details',
  study: 'Study',
  transcript: 'Transcript',
} as const satisfies Record<TalkEditorPart, string>;

interface TalkEditorSidebarProps {
  actionError: string | null;
  control: Control<TalkFormData>;
  failedPart: TalkEditorPart | null;
  isMainActionPending: boolean;
  isPublishBlocked: boolean;
  isPublishing: boolean;
  mainAction: TalkMainAction;
  onMainAction: () => void;
  onShowFailedPart: () => void;
  pipeline: TalkPipeline;
  saveState: EditorSaveState;
  suggest: SuggestTalkDetails;
}

/** True when the box shows anything under the main button. */
export function hasTalkEditorAttention({
  actionError,
  failedPart,
  isPublishBlocked,
  pipeline,
}: Pick<
  TalkEditorSidebarProps,
  'actionError' | 'failedPart' | 'isPublishBlocked' | 'pipeline'
>) {
  return Boolean(
    isPublishBlocked ||
    failedPart ||
    actionError ||
    pipeline?.alerts.length ||
    pipeline?.nextStep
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

function NextStepButton({
  isPublishing,
  pipeline,
}: {
  isPublishing: boolean;
  pipeline: NonNullable<TalkPipeline>;
}) {
  const { nextStep } = pipeline;

  if (!nextStep) {
    return null;
  }

  return (
    <Button
      className="self-start"
      data-testid="talk-pipeline-action"
      disabled={pipeline.isNextStepDisabled}
      loading={nextStep.action === 'publish-study' && isPublishing}
      onClick={pipeline.handleNextStep}
      size="sm"
      type="button"
      variant="outline"
    >
      {NEXT_STEP_ACTION_LABEL[nextStep.action]}
    </Button>
  );
}

/**
 * The talk's one status box: Status picks what the main button does, and
 * everything that needs the admin sits under that button.
 */
export function TalkEditorSidebar({
  actionError,
  control,
  failedPart,
  isMainActionPending,
  isPublishBlocked,
  isPublishing,
  mainAction,
  onMainAction,
  onShowFailedPart,
  pipeline,
  saveState,
  suggest,
}: TalkEditorSidebarProps) {
  return (
    <div className="flex w-full flex-col gap-4">
      <EditorSaveIndicator saveState={saveState} />
      <SelectField
        control={control}
        label="Status"
        name="status"
        options={STATUS_OPTIONS}
      />
      <Button
        data-testid="editor-save"
        disabled={isPublishBlocked}
        loading={isMainActionPending}
        onClick={onMainAction}
        type="button"
      >
        {TALK_MAIN_ACTION_LABEL[mainAction]}
      </Button>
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
        {pipeline ? (
          <NextStepButton isPublishing={isPublishing} pipeline={pipeline} />
        ) : null}
      </div>
      <section aria-label="Talk progress" className="flex flex-col gap-3">
        <h2 className="text-sm font-medium">Progress</h2>
        {pipeline ? <TalkPipelineChecklist stages={pipeline.stages} /> : null}
        <SuggestTalkDetailsButton suggest={suggest} />
      </section>
    </div>
  );
}

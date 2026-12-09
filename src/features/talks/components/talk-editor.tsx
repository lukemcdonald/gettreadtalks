'use client';

import type { CollectionListItem } from '@/features/collections/types';
import type { SpeakerListItem } from '@/features/speakers/types';
import type { TalkEditorPart } from '@/features/talks/components/use-talk-editor';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { TalkFeature, TalkWithTopicIds } from '@/features/talks/types';
import type { TopicListItem } from '@/features/topics/types';
import type { StatusPrefill } from '@/lib/entities/status-prefill';
import type { Control } from 'react-hook-form';

import { useWatch } from 'react-hook-form';

import {
  EditorShell,
  UnsavedChangesDialog,
  getEditorSaveState,
  useListReturnPath,
} from '@/components/editor-shell';
import { ManageStatusBadge } from '@/components/manage-table/manage-status-badge';
import { Button, FormError, SelectField } from '@/components/ui';
import { UnsavedStatusNotice } from '@/components/unsaved-status-notice';
import { isEligibleStudyDraft } from '@/convex/model/talkFeatures/helpers';
import { EditTalkStudyPanel } from '@/features/talks/components/edit-talk-study-panel';
import { EditTalkTabs } from '@/features/talks/components/edit-talk-tabs';
import { EditTalkTranscriptPanel } from '@/features/talks/components/edit-talk-transcript-panel';
import { TalkFormFields } from '@/features/talks/components/talk-form-fields';
import { TalkPipelineChecklist } from '@/features/talks/components/talk-pipeline-checklist';
import { TalkSummaryFields } from '@/features/talks/components/talk-summary-fields';
import { UrlChangeDialog } from '@/features/talks/components/url-change-dialog';
import {
  TALK_EDITOR_PART_TAB,
  useTalkEditor,
} from '@/features/talks/components/use-talk-editor';
import { hasTalkTranscriptSource } from '@/features/talks/utils';

const FORM_ID = 'talk-editor-form';

const TALK_EDITOR_PART_LABEL = {
  details: 'Details',
  study: 'Study',
  transcript: 'Transcript',
} as const satisfies Record<TalkEditorPart, string>;

const EDITABLE_STATUS_OPTIONS = [
  { label: 'Backlog', value: 'backlog' },
  { label: 'Approved', value: 'approved' },
  { label: 'Archived', value: 'archived' },
];

const PUBLISHED_STATUS_OPTION = { label: 'Published', value: 'published' };

interface TalkEditorProps {
  collections: CollectionListItem[];
  hasTranscript?: boolean;
  speakers: SpeakerListItem[];
  statusPrefill?: StatusPrefill;
  studyFeature?: TalkFeature | null;
  talk: TalkWithTopicIds;
  topics: TopicListItem[];
}

/** Published is reached through Publish, so it is only listed while the talk is published. */
function TalkStatusSelect({
  control,
  isPublished,
}: {
  control: Control<TalkFormData>;
  isPublished: boolean;
}) {
  return (
    <SelectField
      control={control}
      label="Status"
      name="status"
      options={
        isPublished
          ? [...EDITABLE_STATUS_OPTIONS, PUBLISHED_STATUS_OPTION]
          : EDITABLE_STATUS_OPTIONS
      }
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

/**
 * Publish while the talk is unpublished; once published, Publish study only
 * when a study draft is waiting. Unpublishing goes through Status and Save.
 */
function TalkPublishAction({
  hasErrors,
  isPublished,
  isPublishing,
  onPublish,
  study,
}: {
  hasErrors: boolean;
  isPublished: boolean;
  isPublishing: boolean;
  onPublish: () => void;
  study: TalkFeature | null | undefined;
}) {
  if (isPublished && !(study && isEligibleStudyDraft(study))) {
    return null;
  }

  return (
    <>
      <Button
        data-testid="editor-publish"
        disabled={hasErrors}
        loading={isPublishing}
        onClick={onPublish}
        type="button"
        variant="outline"
      >
        {isPublished ? 'Publish study' : 'Publish'}
      </Button>
      {hasErrors ? (
        <p
          className="text-muted-foreground text-sm"
          data-testid="editor-publish-reason"
        >
          Fix the highlighted details to publish.
        </p>
      ) : null}
    </>
  );
}

// fallow-ignore-next-line complexity
export function TalkEditor({
  collections,
  hasTranscript = false,
  speakers,
  statusPrefill,
  studyFeature,
  talk,
  topics,
}: TalkEditorProps) {
  const backHref = useListReturnPath('talks');
  const editor = useTalkEditor({
    hasTranscript,
    statusPrefill,
    studyFeature,
    talk,
  });
  const { details, failedPart, isSaving, save, study, summary, tabs } = editor;
  const mediaUrl = useWatch({
    control: details.form.control,
    name: 'mediaUrl',
  });
  // Generation reads the saved talk, so an unsaved URL does not count.
  const canGenerate = hasTalkTranscriptSource(talk.mediaUrl);
  const hasDetailsErrors =
    Object.keys(details.form.formState.errors).length > 0;

  return (
    <>
      <EditorShell
        actions={
          <>
            <TalkStatusSelect
              control={details.form.control}
              isPublished={talk.status === 'published'}
            />
            {failedPart ? (
              <FailedPartNotice
                onOpen={() => {
                  tabs.handleTabChange(TALK_EDITOR_PART_TAB[failedPart]);
                }}
                part={failedPart}
              />
            ) : null}
            <Button
              data-testid="editor-save"
              loading={isSaving}
              onClick={() => {
                save();
              }}
              type="button"
            >
              Save
            </Button>
            <TalkPublishAction
              hasErrors={hasDetailsErrors}
              isPublished={talk.status === 'published'}
              isPublishing={editor.isPublishing}
              onPublish={editor.handlePublish}
              study={study.feature}
            />
            {editor.actionError ? (
              <p className="text-destructive text-sm" role="alert">
                {editor.actionError}
              </p>
            ) : null}
          </>
        }
        backHref={backHref}
        backLabel="Talks"
        saveState={getEditorSaveState({
          isDirty: editor.isDirty,
          isPending: isSaving,
        })}
        sidebar={
          <TalkPipelineChecklist
            details={{ hasErrors: hasDetailsErrors, isDirty: editor.isDirty }}
            isPublishing={editor.isPublishing}
            isStudyReviewed={
              tabs.hasOpenedStudy ||
              study.feature?.manuallyEditedAt !== undefined
            }
            onPublish={editor.handlePublish}
            onSave={save}
            onShowTab={tabs.handleTabChange}
            talkId={talk._id}
          />
        }
        status={<ManageStatusBadge status={talk.status} />}
        testId="talk-editor"
        title={talk.title}
      >
        <div className="flex flex-col gap-6">
          <EditTalkTabs
            onValueChange={tabs.handleTabChange}
            studyStatus={studyFeature?.status}
            value={tabs.tab}
          />
          {tabs.tab === 'content' ? (
            <form
              className="space-y-4"
              id={FORM_ID}
              onSubmit={(event) => {
                event.preventDefault();
                save();
              }}
            >
              {details.unsavedStatus ? (
                <UnsavedStatusNotice status={details.unsavedStatus} />
              ) : null}
              <FormError error={details.form.formState.errors.root} />
              <FormError error={summary.form.formState.errors.root} />
              <TalkFormFields
                collections={collections}
                form={details.form}
                hasTranscript={summary.hasTranscript}
                speakers={speakers}
                talkId={talk._id}
                topics={topics}
              />
              <TalkSummaryFields
                canGenerate={canGenerate}
                form={summary.form}
                hasTranscript={summary.hasTranscript}
                onFlagsChange={summary.handleFlagsChange}
                summaryFlags={summary.summaryFlags}
                talkId={talk._id}
              />
            </form>
          ) : null}
          {tabs.tab === 'study' ? (
            <EditTalkStudyPanel
              canGenerate={canGenerate}
              hasTranscript={summary.hasTranscript}
              study={study}
              talkId={talk._id}
            />
          ) : null}
          {tabs.tab === 'transcript' ? (
            <EditTalkTranscriptPanel
              draft={editor.transcript.draft}
              error={editor.transcript.error}
              isSaving={isSaving}
              mediaUrl={mediaUrl}
              onDraftChange={editor.transcript.handleDraftChange}
              savedMediaUrl={talk.mediaUrl}
              talkId={talk._id}
            />
          ) : null}
        </div>
      </EditorShell>
      <UrlChangeDialog {...editor.urlChangeDialog} />
      <UnsavedChangesDialog {...editor.guard} />
    </>
  );
}

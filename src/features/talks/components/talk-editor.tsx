'use client';

import type { CollectionListItem } from '@/features/collections/types';
import type { SpeakerListItem } from '@/features/speakers/types';
import type { TalkFeature, TalkWithTopicIds } from '@/features/talks/types';
import type { EditTalkTab } from '@/features/talks/utils';
import type { TopicListItem } from '@/features/topics/types';
import type { StatusPrefill } from '@/lib/entities/status-prefill';

import { useState } from 'react';
import { useWatch } from 'react-hook-form';

import {
  EditorShell,
  UnsavedChangesDialog,
  getEditorSaveState,
  useListReturnPath,
} from '@/components/editor-shell';
import { FormError } from '@/components/ui';
import { UnsavedStatusNotice } from '@/components/unsaved-status-notice';
import { EditTalkStudyPanel } from '@/features/talks/components/edit-talk-study-panel';
import { EditTalkTabs } from '@/features/talks/components/edit-talk-tabs';
import { EditTalkTranscriptPanel } from '@/features/talks/components/edit-talk-transcript-panel';
import {
  useSuggestTalkDetails,
  useTalkDetailSuggestions,
} from '@/features/talks/components/suggest-talk-details-button';
import { TalkEditorMobileBar } from '@/features/talks/components/talk-editor-mobile-bar';
import {
  TalkEditorSidebar,
  hasTalkEditorAttention,
} from '@/features/talks/components/talk-editor-sidebar';
import { getTalkMainAction } from '@/features/talks/components/talk-editor-utils';
import { TalkFormFields } from '@/features/talks/components/talk-form-fields';
import { useTalkPipeline } from '@/features/talks/components/talk-pipeline-checklist';
import { TalkSummaryFields } from '@/features/talks/components/talk-summary-fields';
import { UrlChangeDialog } from '@/features/talks/components/url-change-dialog';
import {
  TALK_EDITOR_PART_TAB,
  useTalkEditor,
} from '@/features/talks/components/use-talk-editor';
import { hasTalkTranscriptSource } from '@/features/talks/utils';

const FORM_ID = 'talk-editor-form';

interface TalkEditorProps {
  collections: CollectionListItem[];
  hasTranscript?: boolean;
  speakers: SpeakerListItem[];
  statusPrefill?: StatusPrefill;
  studyFeature?: TalkFeature | null;
  talk: TalkWithTopicIds;
  topics: TopicListItem[];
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
  const [mediaUrl, selectedStatus] = useWatch({
    control: details.form.control,
    name: ['mediaUrl', 'status'],
  });
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  // Generation reads the saved talk, so an unsaved URL does not count.
  const canGenerate = hasTalkTranscriptSource(talk.mediaUrl);
  const hasDetailsErrors =
    Object.keys(details.form.formState.errors).length > 0;
  const mainAction = getTalkMainAction(
    talk.status ?? 'backlog',
    selectedStatus
  );
  const isPublishBlocked = mainAction === 'publish' && hasDetailsErrors;
  const saveState = getEditorSaveState({
    isDirty: editor.isDirty,
    isPending: isSaving,
  });

  /** Tab switches from the drawer close it so the tab is visible. */
  function showTab(tab: EditTalkTab) {
    setIsDrawerOpen(false);
    tabs.handleTabChange(tab);
  }

  const pipeline = useTalkPipeline({
    hasValidationErrors: hasDetailsErrors,
    isStudyReviewed:
      tabs.hasOpenedStudy || study.feature?.manuallyEditedAt !== undefined,
    onPublishStudy: editor.handlePublish,
    onShowTab: showTab,
    talkId: talk._id,
  });
  const suggestions = useTalkDetailSuggestions(details.form, talk._id);
  const suggest = useSuggestTalkDetails({
    hasNewSuggestions: suggestions.hasNewSuggestions,
    hasTranscript: summary.hasTranscript,
    suggestions: suggestions.suggestions,
    talkId: talk._id,
  });

  function handleMainAction() {
    if (mainAction === 'publish') {
      editor.handlePublish();
    } else {
      save();
    }
  }

  const isMainActionPending = isSaving || editor.isPublishing;
  const attention = {
    actionError: editor.actionError,
    failedPart,
    isPublishBlocked,
    pipeline,
  };
  const sidebar = (
    <TalkEditorSidebar
      {...attention}
      control={details.form.control}
      isMainActionPending={isMainActionPending}
      isPublishing={editor.isPublishing}
      mainAction={mainAction}
      onMainAction={handleMainAction}
      onShowFailedPart={() => {
        if (failedPart) {
          showTab(TALK_EDITOR_PART_TAB[failedPart]);
        }
      }}
      saveState={saveState}
      suggest={suggest}
    />
  );

  return (
    <>
      <EditorShell
        actions={sidebar}
        backHref={backHref}
        backLabel="Talks"
        mobileBar={
          <TalkEditorMobileBar
            isMainActionDisabled={isPublishBlocked}
            isMainActionPending={isMainActionPending}
            mainAction={mainAction}
            needsAttention={hasTalkEditorAttention(attention)}
            onMainAction={handleMainAction}
            onOpenChange={setIsDrawerOpen}
            open={isDrawerOpen}
            saveState={saveState}
            stages={pipeline?.stages}
          >
            {sidebar}
          </TalkEditorMobileBar>
        }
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

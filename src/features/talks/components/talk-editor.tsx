'use client';

import type { CollectionListItem } from '@/features/collections/types';
import type { SpeakerListItem } from '@/features/speakers/types';
import type { TalkFeature, TalkWithTopicIds } from '@/features/talks/types';
import type { EditTalkTab } from '@/features/talks/utils';
import type { TopicListItem } from '@/features/topics/types';

import { useState } from 'react';
import { useWatch } from 'react-hook-form';

import {
  EditorShell,
  UnsavedChangesDialog,
  getEditorSaveState,
  useListReturnPath,
} from '@/components/editor-shell';
import { FormError } from '@/components/ui';
import {
  EditTalkStudyPanel,
  TalkStudySection,
} from '@/features/talks/components/edit-talk-study-panel';
import { EditTalkTabs } from '@/features/talks/components/edit-talk-tabs';
import {
  EditTalkTranscriptPanel,
  TalkTranscriptSection,
} from '@/features/talks/components/edit-talk-transcript-panel';
import { useSuggestTalkDetails } from '@/features/talks/components/suggest-talk-details-button';
import { TalkEditorMobileBar } from '@/features/talks/components/talk-editor-mobile-bar';
import {
  TalkEditorActions,
  TalkEditorSidebar,
  TalkProgressSection,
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
  studyFeature?: TalkFeature | null;
  talk: TalkWithTopicIds;
  topics: TopicListItem[];
}

// fallow-ignore-next-line complexity
export function TalkEditor({
  collections,
  hasTranscript = false,
  speakers,
  studyFeature,
  talk,
  topics,
}: TalkEditorProps) {
  const backHref = useListReturnPath('talks');
  const editor = useTalkEditor({
    hasTranscript,
    studyFeature,
    talk,
  });
  const { details, failedPart, isSaving, study, summary, tabs } = editor;
  const mediaUrl = useWatch({
    control: details.form.control,
    name: 'mediaUrl',
  });
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  // Generation reads the saved talk, so an unsaved URL does not count.
  const canGenerate = hasTalkTranscriptSource(talk.mediaUrl);
  const hasDetailsErrors =
    Object.keys(details.form.formState.errors).length > 0;
  const isPublished = talk.status === 'published';
  const mainAction = getTalkMainAction(talk.status);
  const isPublishBlocked = mainAction === 'publish' && hasDetailsErrors;
  const saveState = getEditorSaveState({
    isDirty: editor.isDirty,
    isPending: isSaving,
  });

  function showTab(tab: EditTalkTab) {
    setIsDrawerOpen(false);
    tabs.handleTabChange(tab);
  }

  const pipeline = useTalkPipeline({
    isStudyReviewed:
      tabs.hasOpenedStudy || study.feature?.manuallyEditedAt !== undefined,
    onShowTab: showTab,
    talkId: talk._id,
  });
  const suggest = useSuggestTalkDetails({
    form: details.form,
    hasTranscript: summary.hasTranscript,
    talkId: talk._id,
  });

  function handleMainAction() {
    if (mainAction === 'publish') {
      editor.handlePublish();
    } else {
      editor.handleSave();
    }
  }

  const isMainActionPending = isSaving || editor.isPublishing;
  const attention = {
    actionError: editor.actionError,
    failedPart,
    isPublishBlocked,
    pipeline,
  };

  function renderActions(testId: string) {
    return (
      <TalkEditorActions
        isPending={isMainActionPending}
        isPublishBlocked={isPublishBlocked}
        mainAction={mainAction}
        onMainAction={handleMainAction}
        onSaveDraft={editor.handleSave}
        onUnpublish={editor.handleUnpublish}
        saveState={saveState}
        suggest={suggest}
        talk={talk}
        testId={testId}
      />
    );
  }

  const sidebar = (
    <TalkEditorSidebar
      {...attention}
      actions={renderActions('editor-save')}
      isPublished={isPublished}
      suggestStatus={suggest.statusText ?? null}
      onShowFailedPart={() => {
        if (failedPart) {
          showTab(TALK_EDITOR_PART_TAB[failedPart]);
        }
      }}
    >
      {tabs.tab === 'content' ? (
        <TalkProgressSection onShowTab={showTab} pipeline={pipeline} />
      ) : null}
      {tabs.tab === 'study' ? (
        <TalkStudySection
          canGenerate={canGenerate}
          hasTranscript={summary.hasTranscript}
          isTalkPublished={isPublished}
          isSaving={isMainActionPending}
          isUpdatingStatus={editor.isUpdatingStudyStatus}
          onStatusChange={editor.handleStudyStatus}
          study={study}
          talkId={talk._id}
        />
      ) : null}
      {tabs.tab === 'transcript' ? (
        <TalkTranscriptSection
          mediaUrl={mediaUrl}
          savedMediaUrl={talk.mediaUrl}
          talkId={talk._id}
        />
      ) : null}
    </TalkEditorSidebar>
  );

  return (
    <>
      <EditorShell
        // One copy at a time, so the drawer's fields never share ids with the aside.
        actions={isDrawerOpen ? null : sidebar}
        backHref={backHref}
        backLabel="Talks"
        mobileBar={
          <TalkEditorMobileBar
            actions={renderActions('editor-bar-action')}
            needsAttention={hasTalkEditorAttention(attention)}
            onOpenChange={setIsDrawerOpen}
            open={isDrawerOpen}
            saveState={saveState}
            stages={pipeline?.stages}
          >
            {sidebar}
          </TalkEditorMobileBar>
        }
        status={talk.status}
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
                editor.handleSave();
              }}
            >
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
          {tabs.tab === 'study' ? <EditTalkStudyPanel study={study} /> : null}
          {tabs.tab === 'transcript' ? (
            <EditTalkTranscriptPanel
              draft={editor.transcript.draft}
              error={editor.transcript.error}
              isSaving={isSaving}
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

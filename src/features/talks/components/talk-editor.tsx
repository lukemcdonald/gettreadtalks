'use client';

import type { CollectionListItem } from '@/features/collections/types';
import type { SpeakerListItem } from '@/features/speakers/types';
import type { FetchRepeatTalk } from '@/features/talks/components/repeat-talk-warning';
import type { TalkTranscriptDraft } from '@/features/talks/components/talk-transcript-editor';
import type {
  TalkEditorLive,
  TalkEditorServerActions,
} from '@/features/talks/components/use-talk-editor';
import type { TalkFeature, TalkWithTopicIds } from '@/features/talks/types';
import type { EditTalkTab } from '@/features/talks/utils';
import type { TopicListItem } from '@/features/topics/types';
import type { ReactNode } from 'react';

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
import { TalkEditorMobileBar } from '@/features/talks/components/talk-editor-mobile-bar';
import {
  TalkEditorActions,
  TalkEditorSidebar,
  TalkProgressSection,
  hasTalkEditorAttention,
} from '@/features/talks/components/talk-editor-sidebar';
import {
  getTalkMainAction,
  resolveStudyGuidePath,
  resolveTalkPublicPath,
} from '@/features/talks/components/talk-editor-utils';
import { TalkFormFields } from '@/features/talks/components/talk-form-fields';
import { getTalkPipeline } from '@/features/talks/components/talk-pipeline-checklist';
import {
  TalkSuggestionsDrawer,
  useTalkSuggestionRows,
} from '@/features/talks/components/talk-suggestions-drawer';
import { TalkSummaryFields } from '@/features/talks/components/talk-summary-fields';
import { UrlChangeDialog } from '@/features/talks/components/url-change-dialog';
import {
  TALK_EDITOR_PART_TAB,
  useTalkEditor,
} from '@/features/talks/components/use-talk-editor';
import { hasTalkTranscriptSource } from '@/features/talks/utils';

const FORM_ID = 'talk-editor-form';

export interface TalkEditorProps extends TalkEditorServerActions {
  collections: CollectionListItem[];
  fetchRepeatTalk: FetchRepeatTalk;
  hasTranscript?: boolean;
  live: TalkEditorLive;
  /** Renders the transcript editor, which loads the saved text when it mounts. */
  renderTranscriptEditor: (draft: TalkTranscriptDraft) => ReactNode;
  speakers: SpeakerListItem[];
  studyFeature?: TalkFeature | null;
  talk: TalkWithTopicIds;
  topics: TopicListItem[];
  transcriptFetchControls: ReactNode;
}

// fallow-ignore-next-line complexity
export function TalkEditor({
  collections,
  destroyTalkAction,
  fetchRepeatTalk,
  hasTranscript = false,
  live,
  publishTalkAction,
  renderTranscriptEditor,
  speakers,
  studyFeature,
  talk,
  topics,
  transcriptFetchControls,
  unpublishTalkAction,
  updateTalkAction,
  updateTalkFeatureAction,
}: TalkEditorProps) {
  const backHref = useListReturnPath('talks');
  const editor = useTalkEditor({
    actions: {
      publishTalkAction,
      unpublishTalkAction,
      updateTalkAction,
      updateTalkFeatureAction,
    },
    hasTranscript,
    live,
    studyFeature,
    talk,
  });
  const { details, failedPart, isSaving, study, summary, tabs } = editor;
  const mediaUrl = useWatch({
    control: details.form.control,
    name: 'mediaUrl',
  });
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false);
  // Generation reads the saved talk, so an unsaved URL does not count.
  const isGenerateDisabled =
    mediaUrl.trim() !== talk.mediaUrl.trim() ||
    !(summary.hasTranscript || hasTalkTranscriptSource(talk.mediaUrl));
  // The root error is a failed save, not a detail to fix.
  const hasDetailsErrors = Object.keys(details.form.formState.errors).some(
    (name) => name !== 'root'
  );
  const isPublished = talk.status === 'published';
  const publicPath = resolveTalkPublicPath(talk, speakers);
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

  const pipeline = getTalkPipeline({
    generation: live.generation,
    isStudyReviewed:
      tabs.hasOpenedStudy || study.feature?.manuallyEditedAt !== undefined,
    onShowTab: showTab,
    study: live.studyProgress,
    talk: live.talk,
    transcript: live.transcript,
    transcriptFetch: live.transcriptFetch,
  });
  const suggestionRows = useTalkSuggestionRows({
    form: details.form,
    speakers,
    suggestions: pipeline?.detailSuggestions,
    topics,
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
    suggestionCount: suggestionRows.length,
  };

  function renderActions(testId: string) {
    return (
      <TalkEditorActions
        generation={pipeline?.generation}
        isGenerateDisabled={isGenerateDisabled}
        isPending={isMainActionPending}
        mainAction={mainAction}
        onDeleteAction={() => destroyTalkAction(talk._id)}
        onMainAction={handleMainAction}
        onSaveDraft={editor.handleSave}
        onUnpublish={editor.handleUnpublish}
        saveState={saveState}
        talk={talk}
        testId={testId}
        viewUrl={publicPath}
      />
    );
  }

  const sidebar = (
    <TalkEditorSidebar
      {...attention}
      actions={renderActions('editor-save')}
      isPublished={isPublished}
      onReviewSuggestions={() => {
        setIsDrawerOpen(false);
        setIsSuggestionsOpen(true);
      }}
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
          hasStudy={hasLiveStudy(study.feature)}
          hasUnsavedChanges={editor.isDirty}
          isTalkPublished={isPublished}
          studyGuidePath={resolveStudyGuidePath(talk, speakers)}
        />
      ) : null}
      {tabs.tab === 'transcript' ? (
        <TalkTranscriptSection
          fetchControls={transcriptFetchControls}
          mediaUrl={mediaUrl}
          savedMediaUrl={talk.mediaUrl}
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
        title={talk.title || 'Untitled talk'}
      >
        <div className="flex flex-col gap-6">
          <EditTalkTabs onValueChange={tabs.handleTabChange} value={tabs.tab} />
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
                fetchRepeatTalk={fetchRepeatTalk}
                form={details.form}
                publicPath={publicPath}
                speakers={speakers}
                talkId={talk._id}
                topics={topics}
              />
              <TalkSummaryFields
                flags={live.talk?.summaryFlags}
                form={summary.form}
              />
            </form>
          ) : null}
          {tabs.tab === 'study' ? <EditTalkStudyPanel study={study} /> : null}
          {tabs.tab === 'transcript' ? (
            <EditTalkTranscriptPanel
              editor={renderTranscriptEditor({
                draft: editor.transcript.draft,
                error: editor.transcript.error,
                isSaving,
                onDraftChange: editor.transcript.handleDraftChange,
              })}
              savedMediaUrl={talk.mediaUrl}
              transcript={live.transcript}
            />
          ) : null}
        </div>
      </EditorShell>
      <TalkSuggestionsDrawer
        form={details.form}
        onOpenChange={setIsSuggestionsOpen}
        open={isSuggestionsOpen}
        rows={suggestionRows}
      />
      <UrlChangeDialog {...editor.urlChangeDialog} />
      <UnsavedChangesDialog {...editor.guard} />
    </>
  );
}

/** Legacy `draft` rows stay off the site until saved by hand. */
function hasLiveStudy(feature: TalkFeature | null | undefined) {
  return feature?.status !== 'draft' && Boolean(feature?.body.trim());
}

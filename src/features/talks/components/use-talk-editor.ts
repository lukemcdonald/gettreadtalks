'use client';

import type { api } from '@/convex/_generated/api';
import type { destroyTalkAction } from '@/features/talks/actions/destroy-talk';
import type { publishTalkAction } from '@/features/talks/actions/publish-talk';
import type { unpublishTalkAction } from '@/features/talks/actions/unpublish-talk';
import type { updateTalkAction } from '@/features/talks/actions/update-talk';
import type { updateTalkFeatureAction } from '@/features/talks/actions/update-talk-study';
import type { TalkUrlChange } from '@/features/talks/components/talk-editor-utils';
import type {
  TalkGenerationControls,
  TalkTranscriptFetchActions,
} from '@/features/talks/components/talk-pipeline-checklist';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type {
  TalkFeature,
  TalkId,
  TalkWithTopicIds,
} from '@/features/talks/types';
import type { EditTalkTab } from '@/features/talks/utils';
import type { FunctionReturnType } from 'convex/server';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';

import { useUnsavedChangesGuard } from '@/components/editor-shell';
import { toastManager } from '@/components/ui/primitives/toast';
import { useTalkStudyPanelForm } from '@/features/talks/components/edit-talk-study-panel';
import {
  getMissingPublishFields,
  getTalkFormValues,
  getUrlChangeForTalk,
} from '@/features/talks/components/talk-editor-utils';
import { useTalkSummaryEditorForm } from '@/features/talks/components/talk-summary-fields';
import { talkFormSchema } from '@/features/talks/schemas/talk-form';
import { getEditTalkTab } from '@/features/talks/utils';
import {
  resetToSubmittedValues,
  useEditorSubmit,
} from '@/lib/forms/use-editor-submit';
import { reportUnexpectedError } from '@/services/errors';

/** The part of the talk a failed Save belongs to, and the tab that shows it. */
export const TALK_EDITOR_PART_TAB = {
  details: 'content',
  study: 'study',
  transcript: 'transcript',
} as const satisfies Record<string, EditTalkTab>;

export type TalkEditorPart = keyof typeof TALK_EDITOR_PART_TAB;

export interface TalkEditorServerActions {
  destroyTalkAction: typeof destroyTalkAction;
  publishTalkAction: typeof publishTalkAction;
  unpublishTalkAction: typeof unpublishTalkAction;
  updateTalkAction: typeof updateTalkAction;
  updateTalkFeatureAction: typeof updateTalkFeatureAction;
}

export interface TalkEditorLive {
  generation: TalkGenerationControls;
  study: TalkFeature | null | undefined;
  studyProgress:
    | FunctionReturnType<typeof api.talkFeatures.getTalkFeatureProgress>
    | undefined;
  talk: FunctionReturnType<typeof api.talks.getTalk> | undefined;
  transcript:
    | FunctionReturnType<typeof api.talks.getTalkTranscript>
    | undefined;
  transcriptFetch: TalkTranscriptFetchActions;
  updateTranscript: {
    error: Error | null;
    save: (args: { talkId: TalkId; text: string }) => Promise<unknown>;
  };
}

interface SaveOptions {
  /** Ask before a save that moves the talk's public address. */
  confirmsUrlChange?: boolean;
}

interface PendingUrlChange {
  change: TalkUrlChange;
  resolve: (confirmed: boolean) => void;
}

/** Validates a form and returns its values, or `null` when invalid. */
async function getValidValues<TFieldValues extends FieldValues>(
  form: UseFormReturn<TFieldValues>
) {
  return (await form.trigger()) ? form.getValues() : null;
}

/**
 * Follows the saved talk, which an AI chat can also change, and keeps unsaved
 * edits. Holds still during a save, so its result never reads as a new edit.
 */
function useTalkDetailsForm(
  talk: TalkWithTopicIds,
  { isSaving }: { isSaving: boolean }
) {
  return useForm<TalkFormData>({
    mode: 'onBlur',
    resetOptions: { keepDirtyValues: true },
    // oxlint-disable-next-line typescript/no-explicit-any -- Zod 4 compatibility with zodResolver
    resolver: zodResolver(talkFormSchema as any),
    values: isSaving ? undefined : getTalkFormValues(talk),
  });
}

function useEditTalkTab() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState(() => getEditTalkTab(searchParams.get('tab')));
  const [hasOpenedStudy, setHasOpenedStudy] = useState(tab === 'study');

  function handleTabChange(next: EditTalkTab) {
    if (next === tab) {
      return;
    }

    const params = new URLSearchParams(window.location.search);

    if (next === 'content') {
      params.delete('tab');
    } else {
      params.set('tab', next);
    }

    const query = params.toString();

    setTab(next);
    setHasOpenedStudy((opened) => opened || next === 'study');
    window.history.replaceState(
      window.history.state,
      '',
      query ? `?${query}` : window.location.pathname
    );
  }

  return { handleTabChange, hasOpenedStudy, tab };
}

function useUrlChangeConfirm() {
  const [pending, setPending] = useState<PendingUrlChange | null>(null);

  function close(confirmed: boolean) {
    pending?.resolve(confirmed);
    setPending(null);
  }

  return {
    confirm: (change: TalkUrlChange) =>
      // oxlint-disable-next-line promise/avoid-new -- resolves when the admin answers the dialog
      new Promise<boolean>((resolve) => {
        setPending({ change, resolve });
      }),
    dialogProps: {
      newUrl: pending?.change.newUrl ?? '',
      oldUrl: pending?.change.oldUrl ?? '',
      onConfirm: () => {
        close(true);
      },
      onOpenChange: (open: boolean) => {
        if (!open) {
          close(false);
        }
      },
      open: pending !== null,
    },
  };
}

/**
 * Owns the talk editor's unsaved state (details, summary, study and
 * transcript) and one Save that writes every changed part in order,
 * stopping at the first failure.
 */
// fallow-ignore-next-line complexity
export function useTalkEditor({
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
}: {
  actions: Omit<TalkEditorServerActions, 'destroyTalkAction'>;
  hasTranscript: boolean;
  live: TalkEditorLive;
  studyFeature?: TalkFeature | null;
  talk: TalkWithTopicIds;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const details = { form: useTalkDetailsForm(talk, { isSaving }) };
  const summary = {
    form: useTalkSummaryEditorForm(live.talk ?? null),
    hasTranscript:
      live.transcript === undefined ? hasTranscript : Boolean(live.transcript),
  };
  const study = useTalkStudyPanelForm({
    initialFeature: studyFeature,
    liveFeature: live.study,
  });
  const tabs = useEditTalkTab();
  const urlChange = useUrlChangeConfirm();
  const [transcriptDraft, setTranscriptDraft] = useState<string>();
  const [failedPart, setFailedPart] = useState<TalkEditorPart | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const detailsSubmit = useEditorSubmit({
    form: details.form,
    submit: (data: TalkFormData) =>
      updateTalkAction(
        data,
        talk._id,
        summary.form.formState.isDirty
          ? summary.form.getValues().summary
          : undefined
      ),
  });
  const studySubmit = useEditorSubmit({
    form: study.form,
    submit: (data) => updateTalkFeatureAction(data, talk._id),
  });
  // The draft as last typed, for a Save chain started on an earlier render.
  const latestTranscriptDraft = useRef<string>(undefined);
  const isDirty =
    details.form.formState.isDirty ||
    summary.form.formState.isDirty ||
    study.form.formState.isDirty ||
    transcriptDraft !== undefined;
  const guard = useUnsavedChangesGuard(isDirty);

  function handleTranscriptDraftChange(draft: string | undefined) {
    latestTranscriptDraft.current = draft;
    setTranscriptDraft(draft);
  }

  // Each save step reads `form.formState` at call time, not a render-time
  // copy, so edits made while an earlier step was saving are not skipped.
  async function saveDetails({ confirmsUrlChange }: SaveOptions) {
    if (!(details.form.formState.isDirty || summary.form.formState.isDirty)) {
      return true;
    }

    const [values, summaryValues] = await Promise.all([
      getValidValues(details.form),
      getValidValues(summary.form),
    ]);

    if (!(values && summaryValues)) {
      return false;
    }

    const change = confirmsUrlChange ? getUrlChangeForTalk(talk, values) : null;

    if (change && !(await urlChange.confirm(change))) {
      return null;
    }

    const saved = await detailsSubmit.submitValues(values);

    if (saved) {
      resetToSubmittedValues(summary.form, summaryValues);
    }

    return saved;
  }

  async function saveStudy() {
    if (!study.form.formState.isDirty) {
      return true;
    }

    const values = await getValidValues(study.form);

    return values ? await studySubmit.submitValues(values) : false;
  }

  async function saveTranscript() {
    const draft = latestTranscriptDraft.current;

    if (draft === undefined) {
      return true;
    }

    try {
      await live.updateTranscript.save({
        talkId: talk._id,
        text: draft.trim(),
      });

      if (latestTranscriptDraft.current === draft) {
        handleTranscriptDraftChange(undefined);
      }

      return true;
    } catch {
      // The error is shown on the Transcript tab.
      return false;
    }
  }

  /** Saves every dirty part; resolves `true` when nothing is left unsaved. */
  async function save({ confirmsUrlChange = true }: SaveOptions = {}) {
    if (isSaving) {
      return false;
    }

    setActionError(null);
    setFailedPart(null);
    setIsSaving(true);

    return await saveParts({ confirmsUrlChange })
      .catch((error: unknown) => {
        setActionError(reportUnexpectedError(error));
        return false;
      })
      .finally(() => {
        setIsSaving(false);
      });
  }

  async function handleSave() {
    if (await save()) {
      toastManager.add({ title: 'Saved', type: 'success' });
    }
  }

  /**
   * Saves anything unsaved as a draft, including the publish date, then
   * publishes, so a failed save never puts half the edits live.
   */
  async function handlePublish() {
    if (isPublishing) {
      return;
    }

    const missing = getMissingPublishFields(details.form.getValues());

    if (missing.length > 0) {
      for (const { message, name } of missing) {
        details.form.setError(name, { message, type: 'required' });
      }

      // The Content fields mount after the tab switch, so focus waits a frame.
      tabs.handleTabChange('content');
      requestAnimationFrame(() => {
        details.form.setFocus(missing[0].name);
      });
      return;
    }

    setIsPublishing(true);

    const result = await save()
      .then((saved) => (saved ? publishTalkAction(talk._id) : null))
      .catch((error: unknown) => {
        setActionError(reportUnexpectedError(error));
        return null;
      })
      .finally(() => {
        setIsPublishing(false);
      });

    if (result?.success) {
      toastManager.add({ title: 'Published', type: 'success' });
    } else if (result) {
      setActionError(
        result.errors._form ??
          Object.values(result.errors)[0] ??
          'The talk was not published. Try again.'
      );
    }
  }

  /**
   * Takes the talk down first, then saves any edits as a draft, so a failed
   * save never leaves it live and invalid edits never block taking it down.
   */
  async function handleUnpublish() {
    const result = await unpublishTalkAction(talk._id);

    if (result.success) {
      // The talk is already off the site, so no public address changes.
      await save({ confirmsUrlChange: false });
    }

    return result;
  }

  async function saveParts(options: SaveOptions) {
    const steps = [
      ['details', () => saveDetails(options)],
      ['study', saveStudy],
      ['transcript', saveTranscript],
    ] as const;

    for (const [part, saveStep] of steps) {
      // oxlint-disable-next-line no-await-in-loop -- parts save in order and stop at the first failure
      const saved = await saveStep();

      if (saved === null) {
        return false;
      }

      if (!saved) {
        setFailedPart(part);
        return false;
      }
    }

    return true;
  }

  return {
    details,
    failedPart,
    guard,
    isDirty,
    isPublishing,
    isSaving,
    handlePublish,
    handleSave,
    handleUnpublish,
    actionError,
    study,
    summary,
    tabs,
    transcript: {
      draft: transcriptDraft,
      error: live.updateTranscript.error,
      handleDraftChange: handleTranscriptDraftChange,
    },
    urlChangeDialog: urlChange.dialogProps,
  };
}

'use client';

import type { TalkUrlChange } from '@/features/talks/components/talk-editor-utils';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { TalkFeatureFormData } from '@/features/talks/schemas/talk-study-form';
import type { TalkFeature, TalkWithTopicIds } from '@/features/talks/types';
import type { EditTalkTab } from '@/features/talks/utils';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';

import { useUnsavedChangesGuard } from '@/components/editor-shell';
import { toastManager } from '@/components/ui/primitives/toast';
import { api } from '@/convex/_generated/api';
import { publishTalkAction } from '@/features/talks/actions/publish-talk';
import { unpublishTalkAction } from '@/features/talks/actions/unpublish-talk';
import { updateTalkAction } from '@/features/talks/actions/update-talk';
import { updateTalkFeatureAction } from '@/features/talks/actions/update-talk-study';
import { useTalkStudyPanelForm } from '@/features/talks/components/edit-talk-study-panel';
import {
  getMissingPublishFields,
  getTalkFormValues,
  getUrlChangeForTalk,
} from '@/features/talks/components/talk-editor-utils';
import { useTalkSummaryForm } from '@/features/talks/components/talk-summary-fields';
import { talkFormSchema } from '@/features/talks/schemas/talk-form';
import { getEditTalkTab } from '@/features/talks/utils';
import { useMutation } from '@/hooks';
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

function useTalkDetailsForm(talk: TalkWithTopicIds) {
  return useForm<TalkFormData>({
    mode: 'onBlur',
    // oxlint-disable-next-line typescript/no-explicit-any -- Zod 4 compatibility with zodResolver
    resolver: zodResolver(talkFormSchema as any),
    values: getTalkFormValues(talk),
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
  hasTranscript,
  studyFeature,
  talk,
}: {
  hasTranscript: boolean;
  studyFeature?: TalkFeature | null;
  talk: TalkWithTopicIds;
}) {
  const details = { form: useTalkDetailsForm(talk) };
  const summary = useTalkSummaryForm(talk._id, hasTranscript);
  const study = useTalkStudyPanelForm({
    initialFeature: studyFeature,
    talkId: talk._id,
  });
  const tabs = useEditTalkTab();
  const urlChange = useUrlChangeConfirm();
  const [transcriptDraft, setTranscriptDraft] = useState<string>();
  const transcriptMutation = useMutation(api.talks.updateTalkTranscript);
  const [failedPart, setFailedPart] = useState<TalkEditorPart | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isUpdatingStudyStatus, setIsUpdatingStudyStatus] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const detailsSubmit = useEditorSubmit({
    form: details.form,
    submit: (data: TalkFormData) =>
      updateTalkAction(data, talk._id, summary.getDirtySummary()),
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
  async function saveDetails() {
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

    const change = getUrlChangeForTalk(talk, values);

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
      await transcriptMutation.mutateAsync({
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
  async function save() {
    if (isSaving) {
      return false;
    }

    setActionError(null);
    setFailedPart(null);
    setIsSaving(true);

    const saved = await saveParts()
      .catch((error: unknown) => {
        setActionError(reportUnexpectedError(error));
        return false;
      })
      .finally(() => {
        setIsSaving(false);
      });

    return saved;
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
      for (const [index, { message, name }] of missing.entries()) {
        details.form.setError(
          name,
          { message, type: 'required' },
          { shouldFocus: index === 0 }
        );
      }

      tabs.handleTabChange('content');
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
      await save();
    }

    return result;
  }

  /** Publishes or unpublishes the study now, with its unsaved body, apart from the shared Save. */
  async function handleStudyStatus(status: TalkFeatureFormData['status']) {
    const previousStatus = study.form.getValues('status');

    // The form's saved baseline must carry the new status, or a later Save
    // sends the old one back.
    study.form.setValue('status', status);

    const values = await getValidValues(study.form);

    if (!values) {
      study.form.setValue('status', previousStatus);
      return;
    }

    setIsUpdatingStudyStatus(true);

    let saved = false;

    try {
      saved = await studySubmit.submitValues(values);
    } catch (error) {
      setActionError(reportUnexpectedError(error));
    }

    setIsUpdatingStudyStatus(false);

    if (!saved) {
      study.form.setValue('status', previousStatus);
    }

    if (saved) {
      toastManager.add({
        title: status === 'published' ? 'Study published' : 'Study unpublished',
        type: 'success',
      });
    }
  }

  async function saveParts() {
    const steps = [
      ['details', saveDetails],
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
    isUpdatingStudyStatus,
    handlePublish,
    handleSave,
    handleStudyStatus,
    handleUnpublish,
    actionError,
    study,
    summary,
    tabs,
    transcript: {
      draft: transcriptDraft,
      error: transcriptMutation.error,
      handleDraftChange: handleTranscriptDraftChange,
    },
    urlChangeDialog: urlChange.dialogProps,
  };
}

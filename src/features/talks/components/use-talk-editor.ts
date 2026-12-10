'use client';

import type { TalkUrlChange } from '@/features/talks/components/talk-editor-utils';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { TalkFeature, TalkWithTopicIds } from '@/features/talks/types';
import type { EditTalkTab } from '@/features/talks/utils';
import type { StatusPrefill } from '@/lib/entities/status-prefill';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';

import { useUnsavedChangesGuard } from '@/components/editor-shell';
import { api } from '@/convex/_generated/api';
import { publishTalkAction } from '@/features/talks/actions/publish-talk';
import { updateTalkAction } from '@/features/talks/actions/update-talk';
import { updateTalkFeatureAction } from '@/features/talks/actions/update-talk-study';
import { useTalkStudyPanelForm } from '@/features/talks/components/edit-talk-study-panel';
import {
  getTalkFormValues,
  getUrlChangeForTalk,
} from '@/features/talks/components/talk-editor-utils';
import { useTalkSummaryForm } from '@/features/talks/components/talk-summary-fields';
import { talkFormSchema } from '@/features/talks/schemas/talk-form';
import { getEditTalkTab } from '@/features/talks/utils';
import { useMutation } from '@/hooks';
import { getUnsavedStatusPrefill } from '@/lib/entities/status-prefill';
import {
  resetToSubmittedValues,
  useEditorSubmit,
} from '@/lib/forms/use-editor-submit';
import { useStatusPrefillForm } from '@/lib/forms/use-status-prefill-form';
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

/** Makes `written` the saved status, so a different selected status stays an unsaved edit. */
function keepSelectedStatusUnsaved(
  form: UseFormReturn<TalkFormData>,
  written: TalkFormData['status']
) {
  const selected = form.getValues('status');

  form.resetField('status', { defaultValue: written });

  if (selected !== written) {
    form.setValue('status', selected, { shouldDirty: true });
  }
}

function useTalkDetailsForm(
  talk: TalkWithTopicIds,
  statusPrefill?: StatusPrefill
) {
  const savedValues = getTalkFormValues(talk);
  const unsavedStatus = getUnsavedStatusPrefill(
    savedValues.status,
    statusPrefill
  );
  const displayedValues = unsavedStatus
    ? { ...savedValues, status: unsavedStatus }
    : savedValues;
  const form = useStatusPrefillForm(
    savedValues,
    displayedValues,
    unsavedStatus,
    {
      mode: 'onBlur',
      // oxlint-disable-next-line typescript/no-explicit-any -- Zod 4 compatibility with zodResolver
      resolver: zodResolver(talkFormSchema as any),
    }
  );

  return { form, unsavedStatus };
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
  statusPrefill,
  studyFeature,
  talk,
}: {
  hasTranscript: boolean;
  statusPrefill?: StatusPrefill;
  studyFeature?: TalkFeature | null;
  talk: TalkWithTopicIds;
}) {
  const details = useTalkDetailsForm(talk, statusPrefill);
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
  /** `status` overrides the selected one, so Publish never writes Published itself. */
  async function saveDetails(status?: TalkFormData['status']) {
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

    const sent = { ...values, status: status ?? values.status };
    const saved = await detailsSubmit.submitValues(sent);

    if (saved) {
      resetToSubmittedValues(summary.form, summaryValues);
      keepSelectedStatusUnsaved(details.form, sent.status);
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
  async function save(detailsStatus?: TalkFormData['status']) {
    if (isSaving) {
      return false;
    }

    setActionError(null);
    setFailedPart(null);
    setIsSaving(true);

    const saved = await saveParts(detailsStatus)
      .catch((error: unknown) => {
        setActionError(reportUnexpectedError(error));
        return false;
      })
      .finally(() => {
        setIsSaving(false);
      });

    return saved;
  }

  /**
   * Saves anything unsaved under the saved status, then publishes the talk
   * and its study draft, so a failed publish never leaves the talk live.
   */
  async function handlePublish() {
    if (isPublishing) {
      return;
    }

    setIsPublishing(true);

    const result = await save(talk.status ?? 'backlog')
      .then((saved) => (saved ? publishTalkAction(talk._id) : null))
      .catch((error: unknown) => {
        setActionError(reportUnexpectedError(error));
        return null;
      })
      .finally(() => {
        setIsPublishing(false);
      });

    if (result && !result.success) {
      setActionError(
        result.errors._form ??
          Object.values(result.errors)[0] ??
          'The talk was not published. Try again.'
      );
    }
  }

  async function saveParts(detailsStatus?: TalkFormData['status']) {
    const steps = [
      ['details', () => saveDetails(detailsStatus)],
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
    actionError,
    save,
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

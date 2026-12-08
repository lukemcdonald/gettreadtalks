'use client';

import type { ClipFormData } from '../schemas/clip-form';
import type { ClipId } from '@/features/clips/types';
import type { SpeakerId, SpeakerListItem } from '@/features/speakers/types';
import type { TalkId, TalkListItem } from '@/features/talks/types';
import type { StatusPrefill } from '@/lib/entities/status-prefill';
import type { StatusType } from '@/lib/entities/types';

import { zodResolver } from '@hookform/resolvers/zod';

import { getEditorSaveState } from '@/components/editor-shell';
import { EntityEditorForm } from '@/components/editor-shell/entity-editor-form';
import { Button } from '@/components/ui';
import { toastManager } from '@/components/ui/primitives/toast';
import { UnsavedStatusNotice } from '@/components/unsaved-status-notice';
import { updateClipAction } from '@/features/clips/actions/update-clip';
import { getUnsavedStatusPrefill } from '@/lib/entities/status-prefill';
import { useEditorSubmit } from '@/lib/forms/use-editor-submit';
import { useStatusPrefillForm } from '@/lib/forms/use-status-prefill-form';

import { clipFormSchema } from '../schemas/clip-form';
import { ClipFormFields } from './clip-form-fields';

interface EditClipFormProps {
  clip: {
    _id: ClipId;
    description?: string;
    mediaUrl: string;
    speakerId?: SpeakerId;
    status?: StatusType;
    talkId?: TalkId;
    title: string;
  };
  speakers: SpeakerListItem[];
  statusPrefill?: StatusPrefill;
  talks: TalkListItem[];
}

export function EditClipForm({
  clip,
  speakers,
  statusPrefill,
  talks,
}: EditClipFormProps) {
  const savedStatus = clip.status ?? 'backlog';
  const unsavedStatus = getUnsavedStatusPrefill(savedStatus, statusPrefill);
  const savedValues: ClipFormData = {
    description: clip.description ?? '',
    mediaUrl: clip.mediaUrl,
    speakerId: clip.speakerId,
    status: savedStatus,
    talkId: clip.talkId,
    title: clip.title,
  };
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
      resolver: zodResolver(clipFormSchema as any),
    }
  );

  const { handleSubmit, isPending, submitValues } = useEditorSubmit({
    form,
    onSuccess: () => {
      toastManager.add({ title: 'Clip updated', type: 'success' });
    },
    submit: (data) => updateClipAction(data, clip._id),
  });

  const handlePublish = form.handleSubmit(async (values) => {
    form.setValue('status', 'published');
    await submitValues({ ...values, status: 'published' });
  });

  return (
    <EntityEditorForm
      backLabel="Clips"
      entity="clips"
      error={form.formState.errors.root}
      isDirty={form.formState.isDirty}
      isPending={isPending}
      onSubmit={handleSubmit}
      saveState={getEditorSaveState({
        isDirty: form.formState.isDirty,
        isPending,
      })}
      secondaryActions={
        savedStatus === 'published' ? null : (
          <Button
            data-testid="editor-publish"
            disabled={isPending}
            onClick={handlePublish}
            type="button"
            variant="outline"
          >
            Publish
          </Button>
        )
      }
      status={savedStatus}
      testId="clip-editor"
      title={clip.title}
    >
      {unsavedStatus ? <UnsavedStatusNotice status={unsavedStatus} /> : null}
      <ClipFormFields
        control={form.control}
        speakers={speakers}
        talks={talks}
      />
    </EntityEditorForm>
  );
}

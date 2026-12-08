'use client';

import type { ManageStatus } from '@/components/manage-table';
import type { UpdateSpeakerFormData } from '@/features/speakers/schemas/speaker-form';
import type { Speaker } from '@/features/speakers/types';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { getEditorSaveState } from '@/components/editor-shell';
import { EntityEditorForm } from '@/components/editor-shell/entity-editor-form';
import { toastManager } from '@/components/ui/primitives/toast';
import { updateSpeakerAction } from '@/features/speakers/actions/update-speaker';
import { updateSpeakerSchema } from '@/features/speakers/schemas/speaker-form';
import { getSpeakerName } from '@/features/speakers/utils';
import { useEditorSubmit } from '@/lib/forms/use-editor-submit';

import { SpeakerFormFields } from './speaker-form-fields';

interface EditSpeakerFormProps {
  speaker: Speaker;
  /** Published when the speaker has public talks or clips; not editable here. */
  status: ManageStatus;
}

export function EditSpeakerForm({ speaker, status }: EditSpeakerFormProps) {
  const form = useForm<UpdateSpeakerFormData>({
    mode: 'onBlur',
    resolver: zodResolver(updateSpeakerSchema),
    values: {
      description: speaker.description ?? '',
      featured: speaker.featured ?? false,
      firstName: speaker.firstName,
      lastName: speaker.lastName,
      ministry: speaker.ministry ?? '',
      role: speaker.role ?? '',
      slug: speaker.slug,
      websiteUrl: speaker.websiteUrl ?? '',
    },
  });

  const { handleSubmit, isPending } = useEditorSubmit({
    form,
    onSuccess: () => {
      toastManager.add({ title: 'Speaker updated', type: 'success' });
    },
    submit: (data) => updateSpeakerAction(data, speaker._id),
  });

  return (
    <EntityEditorForm
      backLabel="Speakers"
      entity="speakers"
      error={form.formState.errors.root}
      isDirty={form.formState.isDirty}
      isPending={isPending}
      onSubmit={handleSubmit}
      saveState={getEditorSaveState({
        isDirty: form.formState.isDirty,
        isPending,
      })}
      status={status}
      testId="speaker-editor"
      title={getSpeakerName(speaker)}
    >
      <SpeakerFormFields control={form.control} mode="edit" />
    </EntityEditorForm>
  );
}

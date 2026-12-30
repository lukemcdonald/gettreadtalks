'use client';

import type { StatusType } from '@/convex/lib/types';
import type { UpdateSpeakerFormData } from '@/features/speakers/schemas/speaker-form';
import type { Speaker } from '@/features/speakers/types';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { EntityEditorForm } from '@/components/editor-shell';
import { toastManager } from '@/components/ui';
import { updateSpeakerAction } from '@/features/speakers/actions/update-speaker';
import { updateSpeakerSchema } from '@/features/speakers/schemas/speaker-form';
import { buildSpeakerPath, getSpeakerName } from '@/features/speakers/utils';
import { useEditorSubmit } from '@/lib/forms/use-editor-submit';

import { SpeakerFormFields } from './speaker-form-fields';

interface EditSpeakerFormProps {
  speaker: Speaker;
  /** Published when the speaker has public talks or clips; not editable here. */
  status: StatusType;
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

  const isDraft = status === 'draft';
  const { handleSubmit, isPending } = useEditorSubmit({
    form,
    onSuccess: () => {
      toastManager.add({ title: 'Speaker updated', type: 'success' });
    },
    submit: (data) => updateSpeakerAction(data, speaker._id),
  });

  return (
    <EntityEditorForm
      entity="speakers"
      error={form.formState.errors.root}
      isDirty={form.formState.isDirty}
      isPending={isPending}
      onSubmit={handleSubmit}
      showSaveState
      status={status}
      statusHint={
        isDraft ? 'Goes live with its first published talk or clip.' : undefined
      }
      testId="speaker-editor"
      title={getSpeakerName(speaker)}
    >
      <SpeakerFormFields
        control={form.control}
        mode="edit"
        publicPath={isDraft ? undefined : buildSpeakerPath(speaker)}
      />
    </EntityEditorForm>
  );
}

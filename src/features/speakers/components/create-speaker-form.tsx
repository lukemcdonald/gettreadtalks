'use client';

import type { CreateSpeakerFormData } from '@/features/speakers/schemas/speaker-form';
import type { Route } from 'next';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';

import { EntityEditorForm } from '@/components/editor-shell/entity-editor-form';
import { toastManager } from '@/components/ui/primitives/toast';
import { createSpeakerAction } from '@/features/speakers/actions/create-speaker';
import { createSpeakerSchema } from '@/features/speakers/schemas/speaker-form';
import { buildEntityEditPath } from '@/lib/entities/paths';
import { useEditorSubmit } from '@/lib/forms/use-editor-submit';

import { SpeakerFormFields } from './speaker-form-fields';

export function CreateSpeakerForm() {
  const router = useRouter();
  const form = useForm<CreateSpeakerFormData>({
    defaultValues: {
      description: '',
      firstName: '',
      lastName: '',
      ministry: '',
      role: '',
      websiteUrl: '',
    },
    mode: 'onBlur',
    resolver: zodResolver(createSpeakerSchema),
  });

  const { handleSubmit, isPending } = useEditorSubmit({
    form,
    onSuccess: (data) => {
      toastManager.add({ title: 'Speaker created', type: 'success' });
      router.replace(buildEntityEditPath('speakers', data.speakerId) as Route);
    },
    submit: createSpeakerAction,
  });

  return (
    <EntityEditorForm
      backLabel="Speakers"
      entity="speakers"
      error={form.formState.errors.root}
      isDirty={form.formState.isDirty}
      isPending={isPending}
      onSubmit={handleSubmit}
      saveLabel="Create Speaker"
      testId="create-speaker-editor"
      title="New Speaker"
    >
      <SpeakerFormFields control={form.control} />
    </EntityEditorForm>
  );
}

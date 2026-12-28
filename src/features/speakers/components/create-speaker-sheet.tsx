'use client';

import type { CreateSpeakerFormData } from '@/features/speakers/schemas/speaker-form';
import type { SpeakerListItem } from '@/features/speakers/types';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { FormSheet } from '@/components/ui';
import { toastManager } from '@/components/ui/primitives/toast';
import { createSpeakerAction } from '@/features/speakers/actions/create-speaker';
import { createSpeakerSchema } from '@/features/speakers/schemas/speaker-form';
import { useCreateFormSheet } from '@/lib/forms/use-create-form-sheet';

import { SpeakerFormFields } from './speaker-form-fields';

interface CreateSpeakerSheetProps {
  onOpenChange: (open: boolean) => void;
  onSpeakerCreated: (speaker: SpeakerListItem) => void;
  open: boolean;
}

export function CreateSpeakerSheet({
  onOpenChange,
  onSpeakerCreated,
  open,
}: CreateSpeakerSheetProps) {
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

  const { handleSubmit, isPending } = useCreateFormSheet({
    form,
    onOpenChange,
    onSuccess: (data, values) => {
      toastManager.add({ title: 'Speaker created', type: 'success' });
      onSpeakerCreated({
        _id: data.speakerId,
        firstName: values.firstName,
        lastName: values.lastName,
        role: values.role || undefined,
      });
    },
    open,
    submit: createSpeakerAction,
  });

  return (
    <FormSheet
      error={form.formState.errors.root}
      isPending={isPending}
      onOpenChange={onOpenChange}
      onSubmit={handleSubmit}
      open={open}
      submitLabel="Create Speaker"
      title="Add New Speaker"
    >
      <SpeakerFormFields control={form.control} />
    </FormSheet>
  );
}

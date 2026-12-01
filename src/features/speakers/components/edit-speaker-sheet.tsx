'use client';

import type { UpdateSpeakerFormData } from '@/features/speakers/schemas/speaker-form';
import type { Speaker } from '@/features/speakers/types';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { useSheetRoute } from '@/app/@sheet/_hooks/use-sheet-route';
import { FormSheet } from '@/components/ui';
import { toastManager } from '@/components/ui/primitives/toast';
import { updateSpeakerAction } from '@/features/speakers/actions/update-speaker';
import { updateSpeakerSchema } from '@/features/speakers/schemas/speaker-form';
import { useFormSheetSubmit } from '@/lib/forms/use-form-sheet-submit';

import { SpeakerFormFields } from './speaker-form-fields';

interface EditSpeakerSheetProps {
  closeHref?: string;
  speaker: Speaker | null;
}

export function EditSpeakerSheet({
  speaker,
  ...delegated
}: EditSpeakerSheetProps) {
  return speaker ? <EditSpeakerForm {...delegated} speaker={speaker} /> : null;
}

function EditSpeakerForm({
  closeHref,
  speaker,
}: Omit<EditSpeakerSheetProps, 'speaker'> & { speaker: Speaker }) {
  const { handleOpenChange, handleSuccess } = useSheetRoute(closeHref);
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

  const { handleSubmit, isPending } = useFormSheetSubmit({
    form,
    onOpenChange: handleOpenChange,
    onSuccess: () => {
      toastManager.add({ title: 'Speaker updated', type: 'success' });
      handleSuccess();
    },
    submit: (data) => updateSpeakerAction(data, speaker._id),
  });

  return (
    <FormSheet
      error={form.formState.errors.root}
      isPending={isPending}
      onOpenChange={handleOpenChange}
      onSubmit={handleSubmit}
      open
      submitLabel="Save Changes"
      title="Edit Speaker"
    >
      <SpeakerFormFields control={form.control} mode="edit" />
    </FormSheet>
  );
}

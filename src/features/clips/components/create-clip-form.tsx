'use client';

import type { ClipFormData } from '../schemas/clip-form';
import type { createClipAction as CreateClipAction } from '@/features/clips/actions/create-clip';
import type { SpeakerListItem } from '@/features/speakers/types';
import type { TalkListItem } from '@/features/talks/types';
import type { Route } from 'next';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';

import { EntityEditorForm } from '@/components/editor-shell';
import { toastManager } from '@/components/ui';
import { buildEntityEditPath } from '@/lib/entities/paths';
import { useEditorSubmit } from '@/lib/forms/use-editor-submit';

import { clipFormSchema } from '../schemas/clip-form';
import { ClipFormFields } from './clip-form-fields';

interface CreateClipFormProps {
  createClipAction: typeof CreateClipAction;
  speakers: SpeakerListItem[];
  talks: TalkListItem[];
}

export function CreateClipForm({
  createClipAction,
  speakers,
  talks,
}: CreateClipFormProps) {
  const router = useRouter();
  const form = useForm<ClipFormData>({
    defaultValues: {
      description: '',
      mediaUrl: '',
      speakerId: undefined,
      talkId: undefined,
      title: '',
    },
    mode: 'onBlur',
    // oxlint-disable-next-line typescript/no-explicit-any -- Zod 4 compatibility with zodResolver
    resolver: zodResolver(clipFormSchema as any),
  });

  const { handleSubmit, isPending } = useEditorSubmit({
    form,
    onSuccess: (data) => {
      toastManager.add({ title: 'Clip created', type: 'success' });
      router.replace(buildEntityEditPath('clips', data.clipId) as Route);
    },
    submit: createClipAction,
  });

  return (
    <EntityEditorForm
      backLabel="Clips"
      entity="clips"
      error={form.formState.errors.root}
      isDirty={form.formState.isDirty}
      isPending={isPending}
      onSubmit={handleSubmit}
      saveLabel="Create Clip"
      testId="create-clip-editor"
      title="New Clip"
    >
      <ClipFormFields
        control={form.control}
        speakers={speakers}
        talks={talks}
      />
    </EntityEditorForm>
  );
}

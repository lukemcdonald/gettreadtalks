'use client';

import type { CollectionListItem } from '@/features/collections/types';
import type { SpeakerListItem } from '@/features/speakers/types';
import type { createTalkAction as CreateTalkAction } from '@/features/talks/actions/create-talk';
import type { FetchRepeatTalk } from '@/features/talks/components/repeat-talk-warning';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { TalkId } from '@/features/talks/types';
import type { TopicListItem } from '@/features/topics/types';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';

import { EntityEditorForm } from '@/components/editor-shell';
import { toastManager } from '@/components/ui';
import { TalkFormFields } from '@/features/talks/components/talk-form-fields';
import {
  getTalkCreateFormValues,
  talkFormSchema,
} from '@/features/talks/schemas/talk-form';
import { hasTalkTranscriptSource } from '@/features/talks/utils';
import { buildEntityEditPath } from '@/lib/entities/paths';
import { useEditorSubmit } from '@/lib/forms/use-editor-submit';

export function CreateTalkForm({
  collections,
  createTalkAction,
  fetchRepeatTalk,
  speakers,
  topics,
}: {
  collections: CollectionListItem[];
  createTalkAction: typeof CreateTalkAction;
  fetchRepeatTalk: FetchRepeatTalk;
  speakers: SpeakerListItem[];
  topics: TopicListItem[];
}) {
  const router = useRouter();
  const form = useForm<TalkFormData>({
    defaultValues: getTalkCreateFormValues(),
    mode: 'onBlur',
    // oxlint-disable-next-line typescript/no-explicit-any -- Zod 4 compatibility with zodResolver
    resolver: zodResolver(talkFormSchema as any),
  });
  const mediaUrl = useWatch({ control: form.control, name: 'mediaUrl' });
  const { handleSubmit, isPending } = useEditorSubmit({
    form,
    onSuccess: (data) => {
      toastManager.add({ title: 'Talk created', type: 'success' });
      router.replace(buildEntityEditPath('talks', data.talkId as TalkId));
    },
    submit: createTalkAction,
  });

  return (
    <EntityEditorForm
      backLabel="Talks"
      entity="talks"
      error={form.formState.errors.root}
      isDirty={form.formState.isDirty}
      isPending={isPending}
      onSubmit={handleSubmit}
      saveLabel={
        hasTalkTranscriptSource(mediaUrl)
          ? 'Create and Generate'
          : 'Create Talk'
      }
      testId="create-talk-editor"
      title="New Talk"
    >
      <TalkFormFields
        collections={collections}
        fetchRepeatTalk={isPending ? undefined : fetchRepeatTalk}
        form={form}
        speakers={speakers}
        topics={topics}
      />
    </EntityEditorForm>
  );
}

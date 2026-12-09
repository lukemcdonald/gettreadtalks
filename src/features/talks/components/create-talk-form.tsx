'use client';

import type { SpeakerListItem } from '@/features/speakers/types';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { TalkId } from '@/features/talks/types';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';

import { EntityEditorForm } from '@/components/editor-shell';
import { TextField, toastManager, UrlField } from '@/components/ui';
import { SpeakerField } from '@/features/speakers/components/speaker-field';
import { createTalkAction } from '@/features/talks/actions/create-talk';
import { FieldSuggestion } from '@/features/talks/components/field-suggestion';
import { formatTalkCreateGenerationHint } from '@/features/talks/components/talk-generate-status';
import {
  YouTubeTitleLookupStatus,
  useYouTubeTitleLookup,
} from '@/features/talks/components/youtube-title-lookup';
import {
  getTalkCreateFormValues,
  talkFormSchema,
} from '@/features/talks/schemas/talk-form';
import { buildEntityEditPath } from '@/lib/entities/paths';
import { useEditorSubmit } from '@/lib/forms/use-editor-submit';

export function CreateTalkForm({ speakers }: { speakers: SpeakerListItem[] }) {
  const router = useRouter();
  const form = useForm<TalkFormData>({
    defaultValues: getTalkCreateFormValues(),
    mode: 'onBlur',
    // oxlint-disable-next-line typescript/no-explicit-any -- Zod 4 compatibility with zodResolver
    resolver: zodResolver(talkFormSchema as any),
  });
  const { handleSubmit, isPending } = useEditorSubmit({
    form,
    onSuccess: (data) => {
      toastManager.add({ title: 'Talk created', type: 'success' });
      router.replace(buildEntityEditPath('talks', data.talkId as TalkId));
    },
    submit: createTalkAction,
  });
  const mediaUrl = useWatch({ control: form.control, name: 'mediaUrl' });
  const generationHint = formatTalkCreateGenerationHint(mediaUrl);
  const titleLookup = useYouTubeTitleLookup(form);

  return (
    <EntityEditorForm
      backLabel="Talks"
      entity="talks"
      error={form.formState.errors.root}
      isDirty={form.formState.isDirty}
      isPending={isPending}
      onSubmit={handleSubmit}
      saveLabel="Create Talk"
      testId="create-talk-editor"
      title="New Talk"
    >
      <div
        className="space-y-2"
        onBlur={() => {
          titleLookup.lookUp();
        }}
      >
        <UrlField
          control={form.control}
          description={
            titleLookup.statusText ? undefined : (generationHint ?? undefined)
          }
          label="Media URL"
          name="mediaUrl"
          placeholder="https://www.youtube.com/watch?v=..."
          required
        />
        <YouTubeTitleLookupStatus lookup={titleLookup} />
      </div>
      <div className="space-y-2">
        <TextField
          control={form.control}
          label="Title"
          name="title"
          placeholder="The Gospel of Grace"
          required
        />
        <FieldSuggestion
          label="title"
          onDismiss={titleLookup.handleDismissSuggestion}
          onUse={titleLookup.handleUseSuggestion}
          value={titleLookup.suggestedTitle}
        />
      </div>
      <SpeakerField
        control={form.control}
        label="Speaker"
        name="speakerId"
        required
        speakers={speakers}
      />
    </EntityEditorForm>
  );
}

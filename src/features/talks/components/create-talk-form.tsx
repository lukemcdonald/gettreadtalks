'use client';

import type { SpeakerListItem } from '@/features/speakers/types';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { TalkId } from '@/features/talks/types';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';

import { EntityEditorForm } from '@/components/editor-shell';
import { Fieldset, TextField, toastManager, UrlField } from '@/components/ui';
import { SpeakerField } from '@/features/speakers/components/speaker-field';
import { createTalkAction } from '@/features/talks/actions/create-talk';
import { GenerateTalkControls } from '@/features/talks/components/generate-talk-controls';
import { GenerateTalkFillDialog } from '@/features/talks/components/generate-talk-fill-dialog';
import { formatTalkCreateGenerationHint } from '@/features/talks/components/talk-generate-status';
import { useGenerateTalkFromMediaUrl } from '@/features/talks/components/use-generate-talk-from-media-url';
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
    submit: (values: TalkFormData) =>
      createTalkAction({
        ...values,
        prefetchedTranscript: generate.prefetchedTranscript,
      }),
  });
  const [mediaUrl, speakerId, title] = useWatch({
    control: form.control,
    name: ['mediaUrl', 'speakerId', 'title'],
  });
  const generate = useGenerateTalkFromMediaUrl(mediaUrl);
  const generationHint = formatTalkCreateGenerationHint(mediaUrl);
  const fillOptions = { shouldDirty: true, shouldValidate: true };

  return (
    <EntityEditorForm
      backLabel="Talks"
      entity="talks"
      error={form.formState.errors.root}
      isDirty={form.formState.isDirty}
      isPending={isPending}
      isSaveDisabled={generate.isGenerating}
      onSubmit={handleSubmit}
      saveLabel="Create Talk"
      testId="create-talk-editor"
      title="New Talk"
    >
      <Fieldset disabled={generate.isGenerating}>
        <div className="flex flex-col gap-2">
          <UrlField
            control={form.control}
            description={generationHint ?? undefined}
            label="Media URL"
            name="mediaUrl"
            placeholder="https://www.youtube.com/watch?v=..."
            required
          />
          <GenerateTalkControls generate={generate} />
        </div>
        <TextField
          control={form.control}
          label="Title"
          name="title"
          placeholder="The Gospel of Grace"
          required
        />
        <SpeakerField
          control={form.control}
          label="Speaker"
          name="speakerId"
          required
          speakers={speakers}
        />
      </Fieldset>
      {generate.isFillOpen && generate.result ? (
        <GenerateTalkFillDialog
          current={{ speakerId, title }}
          onFill={(values) => {
            if (values.title) {
              form.setValue('title', values.title, fillOptions);
            }
            if (values.speakerId) {
              form.setValue('speakerId', values.speakerId, fillOptions);
            }
          }}
          onOpenChange={generate.handleFillOpenChange}
          open
          result={generate.result}
          speakers={speakers}
        />
      ) : null}
    </EntityEditorForm>
  );
}

'use client';

import type { SpeakerListItem } from '@/features/speakers/types';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { TalkId } from '@/features/talks/types';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';

import {
  EditorShell,
  UnsavedChangesDialog,
  useListReturnPath,
  useUnsavedChangesGuard,
} from '@/components/editor-shell';
import { Button, FormError, TextField, UrlField } from '@/components/ui';
import { SpeakerField } from '@/features/speakers/components/speaker-field';
import { createTalkAction } from '@/features/talks/actions/create-talk';
import { formatTalkCreateGenerationHint } from '@/features/talks/components/talk-generate-status';
import {
  getTalkCreateFormValues,
  talkFormSchema,
} from '@/features/talks/schemas/talk-form';
import { buildEntityEditPath } from '@/lib/entities/paths';
import { useEditorSubmit } from '@/lib/forms/use-editor-submit';

const FORM_ID = 'create-talk-form';

export function CreateTalkForm({ speakers }: { speakers: SpeakerListItem[] }) {
  const router = useRouter();
  const backHref = useListReturnPath('talks');
  const form = useForm<TalkFormData>({
    defaultValues: getTalkCreateFormValues(),
    mode: 'onBlur',
    // oxlint-disable-next-line typescript/no-explicit-any -- Zod 4 compatibility with zodResolver
    resolver: zodResolver(talkFormSchema as any),
  });
  const { handleSubmit, isPending } = useEditorSubmit({
    form,
    onSuccess: (data) => {
      router.replace(buildEntityEditPath('talks', data.talkId as TalkId));
    },
    submit: createTalkAction,
  });
  const guard = useUnsavedChangesGuard(form.formState.isDirty);
  const mediaUrl = useWatch({ control: form.control, name: 'mediaUrl' });
  const generationHint = formatTalkCreateGenerationHint(mediaUrl);

  return (
    <EditorShell
      actions={
        <Button
          data-testid="editor-save"
          form={FORM_ID}
          loading={isPending}
          type="submit"
        >
          Create Talk
        </Button>
      }
      backHref={backHref}
      backLabel="Talks"
      testId="create-talk-editor"
      title="New Talk"
    >
      <form className="space-y-4" id={FORM_ID} onSubmit={handleSubmit}>
        <FormError error={form.formState.errors.root} />
        <UrlField
          control={form.control}
          description={generationHint ?? undefined}
          label="Media URL"
          name="mediaUrl"
          placeholder="https://www.youtube.com/watch?v=..."
          required
        />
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
      </form>
      <UnsavedChangesDialog {...guard} />
    </EditorShell>
  );
}

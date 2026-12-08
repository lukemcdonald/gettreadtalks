'use client';

import type { TopicFormData } from '@/features/topics/schemas/topic-form';
import type { Route } from 'next';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';

import { EntityEditorForm } from '@/components/editor-shell/entity-editor-form';
import { toastManager } from '@/components/ui/primitives/toast';
import { createTopicAction } from '@/features/topics/actions/create-topic';
import { TopicFormFields } from '@/features/topics/components/topic-form-fields';
import { topicFormSchema } from '@/features/topics/schemas/topic-form';
import { buildEntityEditPath } from '@/lib/entities/paths';
import { useEditorSubmit } from '@/lib/forms/use-editor-submit';

export function CreateTopicForm() {
  const router = useRouter();
  const form = useForm<TopicFormData>({
    defaultValues: {
      description: '',
      title: '',
    },
    mode: 'onBlur',
    resolver: zodResolver(topicFormSchema),
  });

  const { handleSubmit, isPending } = useEditorSubmit({
    form,
    onSuccess: (data) => {
      toastManager.add({ title: 'Topic created', type: 'success' });
      router.replace(buildEntityEditPath('topics', data.topicId) as Route);
    },
    submit: createTopicAction,
  });

  return (
    <EntityEditorForm
      backLabel="Topics"
      entity="topics"
      error={form.formState.errors.root}
      isDirty={form.formState.isDirty}
      isPending={isPending}
      onSubmit={handleSubmit}
      saveLabel="Create Topic"
      testId="create-topic-editor"
      title="New Topic"
    >
      <TopicFormFields control={form.control} />
    </EntityEditorForm>
  );
}

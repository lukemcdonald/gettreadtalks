'use client';

import type { updateTopicAction as UpdateTopicAction } from '@/features/topics/actions/update-topic';
import type { TopicFormData } from '@/features/topics/schemas/topic-form';
import type { Topic } from '@/features/topics/types';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import {
  EntityEditorForm,
  getEditorSaveState,
} from '@/components/editor-shell';
import { toastManager } from '@/components/ui';
import { TopicFormFields } from '@/features/topics/components/topic-form-fields';
import { topicFormSchema } from '@/features/topics/schemas/topic-form';
import { useEditorSubmit } from '@/lib/forms/use-editor-submit';

interface EditTopicFormProps {
  topic: Pick<Topic, '_id' | 'description' | 'title'>;
  updateTopicAction: typeof UpdateTopicAction;
}

export function EditTopicForm({
  topic,
  updateTopicAction,
}: EditTopicFormProps) {
  const form = useForm<TopicFormData>({
    mode: 'onBlur',
    resolver: zodResolver(topicFormSchema),
    values: {
      description: topic.description ?? '',
      title: topic.title,
    },
  });

  const { handleSubmit, isPending } = useEditorSubmit({
    form,
    onSuccess: () => {
      toastManager.add({ title: 'Topic updated', type: 'success' });
    },
    submit: (data) => updateTopicAction(data, topic._id),
  });

  return (
    <EntityEditorForm
      backLabel="Topics"
      entity="topics"
      error={form.formState.errors.root}
      isDirty={form.formState.isDirty}
      isPending={isPending}
      onSubmit={handleSubmit}
      saveState={getEditorSaveState({
        isDirty: form.formState.isDirty,
        isPending,
      })}
      testId="topic-editor"
      title={topic.title}
    >
      <TopicFormFields control={form.control} />
    </EntityEditorForm>
  );
}

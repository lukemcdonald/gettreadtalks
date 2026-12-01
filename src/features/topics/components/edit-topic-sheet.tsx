'use client';

import type { TopicFormData } from '@/features/topics/schemas/topic-form';
import type { Topic, TopicId } from '@/features/topics/types';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { FormSheet } from '@/components/ui';
import { toastManager } from '@/components/ui/primitives/toast';
import { updateTopicAction } from '@/features/topics/actions/update-topic';
import { TopicFormFields } from '@/features/topics/components/topic-form-fields';
import { topicFormSchema } from '@/features/topics/schemas/topic-form';
import { useFormSheetSubmit } from '@/lib/forms/use-form-sheet-submit';

interface EditTopicSheetProps {
  onOpenChange: (open: boolean) => void;
  onTopicUpdated: (topicId: TopicId) => void;
  open: boolean;
  topic: Pick<Topic, '_id' | 'description' | 'title'>;
}

export function EditTopicSheet({
  onOpenChange,
  onTopicUpdated,
  open,
  topic,
}: EditTopicSheetProps) {
  const form = useForm<TopicFormData>({
    mode: 'onBlur',
    resolver: zodResolver(topicFormSchema),
    values: {
      description: topic.description ?? '',
      title: topic.title,
    },
  });

  const { handleSubmit, isPending } = useFormSheetSubmit({
    form,
    onOpenChange,
    onSuccess: () => {
      toastManager.add({ title: 'Topic updated', type: 'success' });
      onTopicUpdated(topic._id);
    },
    submit: (data) => updateTopicAction(data, topic._id),
  });

  return (
    <FormSheet
      error={form.formState.errors.root}
      isPending={isPending}
      onOpenChange={onOpenChange}
      onSubmit={handleSubmit}
      open={open}
      submitLabel="Save Changes"
      title="Edit Topic"
    >
      <TopicFormFields control={form.control} />
    </FormSheet>
  );
}

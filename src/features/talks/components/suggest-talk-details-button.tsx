'use client';

import type { Id } from '@/convex/_generated/dataModel';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { TalkId } from '@/features/talks/types';
import type { UseFormReturn } from 'react-hook-form';

import { useQuery } from 'convex/react';
import { useWatch } from 'react-hook-form';

import { api } from '@/convex/_generated/api';
import { getVisibleTalkSuggestions } from '@/features/talks/components/talk-detail-suggestions';
import { useMutation } from '@/hooks';

type SuggestionPart = 'format' | 'scripture' | 'title' | Id<'topics'>;

/** Reads suggestions from the live talk; Use only changes the form, so Save still writes them. */
export function useTalkDetailSuggestions(
  form: UseFormReturn<TalkFormData>,
  talkId: TalkId
) {
  const talk = useQuery(api.talks.getTalk, { id: talkId });
  const dismiss = useMutation(api.talks.dismissTalkDetailSuggestion);
  const [format, scripture, title, topicIds] = useWatch({
    control: form.control,
    name: ['format', 'scripture', 'title', 'topicIds'],
  });
  const suggestions = talk?.detailSuggestions;
  const visible = getVisibleTalkSuggestions(suggestions, {
    format,
    scripture,
    title,
    topicIds,
  });
  const options = { shouldDirty: true, shouldValidate: true };

  return {
    handleDismiss: (part: SuggestionPart) => {
      dismiss.mutate({ part, talkId });
    },
    handleUseFormat: () => {
      if (visible.format) {
        form.setValue('format', visible.format, options);
      }
    },
    handleUseScripture: () => {
      if (visible.scripture) {
        form.setValue('scripture', visible.scripture, options);
      }
    },
    handleUseTitle: () => {
      if (visible.title) {
        form.setValue('title', visible.title, options);
      }
    },
    handleUseTopic: (topicId: Id<'topics'>) => {
      form.setValue('topicIds', [...topicIds, topicId], options);
    },
    suggestions,
    visible,
  };
}

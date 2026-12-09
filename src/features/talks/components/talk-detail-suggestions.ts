import type { TalkDetailSuggestions } from '@/convex/model/talks/validators';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';

/** Shows only suggestions that would change the form; nothing while generating or failed. */
export function getVisibleTalkSuggestions(
  suggestions: TalkDetailSuggestions | null | undefined,
  values: Pick<TalkFormData, 'format' | 'scripture' | 'title' | 'topicIds'>
) {
  if (suggestions?.status !== 'ready') {
    return { format: null, scripture: null, title: null, topicIds: [] };
  }

  const scripture = suggestions.scripture?.trim() || null;
  const title = suggestions.title?.trim() || null;

  return {
    format:
      suggestions.format && suggestions.format !== values.format
        ? suggestions.format
        : null,
    scripture:
      scripture && scripture !== values.scripture?.trim() ? scripture : null,
    title: title && title !== values.title.trim() ? title : null,
    topicIds: (suggestions.topicIds ?? []).filter(
      (topicId) => !values.topicIds.includes(topicId)
    ),
  };
}

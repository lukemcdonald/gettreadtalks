import type { TalkDetailSuggestions } from '@/convex/model/talks/validators';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';

const NO_SUGGESTIONS = {
  format: null,
  scripture: null,
  speakerName: null,
  title: null,
  topicIds: [],
};

function getSuggestionForEmptyField(
  suggestion: string | undefined,
  current: string | undefined
) {
  return current?.trim() ? null : suggestion?.trim() || null;
}

/** Suggestions for empty fields and topics not yet picked; nothing while generating or failed. */
export function getVisibleTalkSuggestions(
  suggestions: TalkDetailSuggestions | null | undefined,
  values: Pick<
    TalkFormData,
    'format' | 'scripture' | 'speakerId' | 'title' | 'topicIds'
  >
) {
  if (suggestions?.status !== 'ready') {
    return NO_SUGGESTIONS;
  }

  return {
    format: values.format ? null : (suggestions.format ?? null),
    scripture: getSuggestionForEmptyField(
      suggestions.scripture,
      values.scripture
    ),
    speakerName: getSuggestionForEmptyField(
      suggestions.speakerName,
      values.speakerId
    ),
    title: getSuggestionForEmptyField(suggestions.title, values.title),
    topicIds: (suggestions.topicIds ?? []).filter(
      (topicId) => !values.topicIds.includes(topicId)
    ),
  };
}

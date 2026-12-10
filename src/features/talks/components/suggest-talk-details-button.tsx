'use client';

import type { Id } from '@/convex/_generated/dataModel';
import type { TalkDetailSuggestions } from '@/convex/model/talks/validators';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { TalkId } from '@/features/talks/types';
import type { UseFormReturn } from 'react-hook-form';

import { useAction, useQuery } from 'convex/react';
import { useState } from 'react';
import { useWatch } from 'react-hook-form';

import { Button } from '@/components/ui';
import { api } from '@/convex/_generated/api';
import { getVisibleTalkSuggestions } from '@/features/talks/components/talk-detail-suggestions';
import { useMutation } from '@/hooks';
import { reportUnexpectedError } from '@/services/errors';

const NO_TRANSCRIPT_TEXT = 'Suggest details needs a transcript.';
const PENDING_TEXT = 'Suggesting details from the transcript...';
const EMPTY_TEXT = 'No new suggestions.';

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

function formatSuggestStatus(args: {
  error: string | null;
  hasTranscript: boolean;
  isEmptyRun: boolean;
  isPending: boolean;
  suggestions: TalkDetailSuggestions | undefined;
}) {
  if (!args.hasTranscript) {
    return NO_TRANSCRIPT_TEXT;
  }
  if (args.isPending) {
    return PENDING_TEXT;
  }
  if (args.error) {
    return args.error;
  }
  if (args.suggestions?.status === 'failed') {
    return args.suggestions.message ?? null;
  }

  return args.isEmptyRun ? EMPTY_TEXT : null;
}

export type SuggestTalkDetails = ReturnType<typeof useSuggestTalkDetails>;

/** Lives in the editor, not the button, so a run's state survives the drawer closing. */
export function useSuggestTalkDetails({
  form,
  hasTranscript,
  talkId,
}: {
  form: UseFormReturn<TalkFormData>;
  hasTranscript: boolean;
  talkId: TalkId;
}) {
  const talk = useQuery(api.talks.getTalk, { id: talkId });
  const suggestions = talk?.detailSuggestions;
  const suggest = useAction(api.talks.suggestTalkDetails);
  const [error, setError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  // The last manual run, judged once its result reaches the live query.
  const [run, setRun] = useState<{
    generatedAt: number;
    isEmpty?: boolean;
  } | null>(null);
  const isPending = isRunning || suggestions?.status === 'pending';
  const isRunResultShown = suggestions?.generatedAt === run?.generatedAt;

  // Read once when the result arrives, so the editor need not watch every field.
  if (run && run.isEmpty === undefined && isRunResultShown) {
    const { format, scripture, title, topicIds } = form.getValues();
    const visible = getVisibleTalkSuggestions(suggestions, {
      format,
      scripture,
      title,
      topicIds,
    });

    setRun({
      ...run,
      isEmpty: !(
        visible.format ||
        visible.scripture ||
        visible.title ||
        visible.topicIds.length > 0
      ),
    });
  }

  async function handleSuggest() {
    setError(null);
    setIsRunning(true);

    try {
      const result = await suggest({ talkId });

      if (result.status === 'failed') {
        setError(result.message);
      } else {
        setRun({ generatedAt: result.generatedAt });
      }
    } catch (error_) {
      setError(reportUnexpectedError(error_));
    }

    setIsRunning(false);
  }

  return {
    handleSuggest,
    // A stored pending left by a crashed run must not block a retry.
    isDisabled: !hasTranscript || isRunning,
    isRunning,
    statusText: formatSuggestStatus({
      error,
      hasTranscript,
      // "No new suggestions." describes only a run that produced nothing visible.
      isEmptyRun: isRunResultShown && run?.isEmpty === true,
      isPending,
      suggestions,
    }),
  };
}

export function SuggestTalkDetailsButton({
  suggest,
}: {
  suggest: SuggestTalkDetails;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        disabled={suggest.isDisabled}
        loading={suggest.isRunning}
        onClick={suggest.handleSuggest}
        size="sm"
        type="button"
        variant="outline"
      >
        Suggest details
      </Button>
      <output
        aria-live="polite"
        className="text-muted-foreground text-sm"
        data-testid="suggest-details-status"
      >
        {suggest.statusText}
      </output>
    </div>
  );
}

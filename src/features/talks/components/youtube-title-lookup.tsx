'use client';

import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { UseFormReturn } from 'react-hook-form';

import { useRef, useState } from 'react';
import { useWatch } from 'react-hook-form';

import { Button } from '@/components/ui';
import { getVideoId } from '@/convex/lib/videoUrl';
import { fetchYouTubeDetailsAction } from '@/features/talks/actions/fetch-youtube-details';
import { reportUnexpectedError } from '@/services/errors';

type Lookup =
  | { kind: 'failed'; message: string; url: string }
  | { kind: 'loading' | 'matches'; url: string }
  | { kind: 'suggested'; title: string; url: string };

const LOOKUP_STATUS_TEXT = {
  loading: 'Looking up the YouTube title...',
  matches: 'Title already matches YouTube.',
} as const;

function getLookupStatusText(lookup: Lookup | null) {
  if (lookup?.kind === 'failed') {
    return lookup.message;
  }

  if (lookup?.kind === 'loading' || lookup?.kind === 'matches') {
    return LOOKUP_STATUS_TEXT[lookup.kind];
  }

  return null;
}

function isYouTubeUrl(url: string) {
  return getVideoId(url)?.service === 'youtube';
}

/**
 * Looks up the YouTube title for the Media URL. An empty, untouched Title is
 * filled; otherwise the title is offered as a suggestion. Each result belongs
 * to the URL it was made for and is dropped once the field holds another URL.
 */
export function useYouTubeTitleLookup(form: UseFormReturn<TalkFormData>) {
  const lookedUpUrl = useRef<string | null>(null);
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const mediaUrl = useWatch({ control: form.control, name: 'mediaUrl' });
  const currentUrl = mediaUrl.trim();
  const current = lookup?.url === currentUrl ? lookup : null;

  function applyFoundTitle(title: string, url: string) {
    const typedTitle = form.getValues('title').trim();

    if (!(typedTitle || form.getFieldState('title').isDirty)) {
      form.setValue('title', title, {
        shouldDirty: true,
        shouldValidate: true,
      });
      setLookup(null);
    } else if (typedTitle === title) {
      setLookup({ kind: 'matches', url });
    } else {
      setLookup({ kind: 'suggested', title, url });
    }
  }

  async function lookUp({ force = false } = {}) {
    const url = form.getValues('mediaUrl').trim();

    if (!isYouTubeUrl(url) || (!force && url === lookedUpUrl.current)) {
      return;
    }

    lookedUpUrl.current = url;
    setLookup({ kind: 'loading', url });

    let result: Awaited<ReturnType<typeof fetchYouTubeDetailsAction>>;

    try {
      result = await fetchYouTubeDetailsAction(url);
    } catch (error) {
      result = { message: reportUnexpectedError(error), status: 'failed' };
    }

    if (form.getValues('mediaUrl').trim() !== url) {
      // A newer lookup owns the state; otherwise let this URL be tried again.
      if (lookedUpUrl.current === url) {
        lookedUpUrl.current = null;
        setLookup(null);
      }

      return;
    }

    if (result.status === 'failed') {
      setLookup({ kind: 'failed', message: result.message, url });

      return;
    }

    applyFoundTitle(result.title, url);
  }

  return {
    canLookUp: isYouTubeUrl(currentUrl),
    handleDismissSuggestion: () => {
      setLookup(null);
    },
    isLoading: current?.kind === 'loading',
    lookUp,
    statusText: getLookupStatusText(current),
    suggestedTitle: current?.kind === 'suggested' ? current.title : null,
    handleUseSuggestion: () => {
      if (current?.kind === 'suggested') {
        form.setValue('title', current.title, {
          shouldDirty: true,
          shouldValidate: true,
        });
      }

      setLookup(null);
    },
  };
}

export type YouTubeTitleLookup = ReturnType<typeof useYouTubeTitleLookup>;

/** Refresh details and the lookup status, shown under Media URL. */
export function YouTubeTitleLookupStatus({
  lookup,
}: {
  lookup: YouTubeTitleLookup;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {lookup.canLookUp ? (
        <Button
          loading={lookup.isLoading}
          onClick={() => {
            lookup.lookUp({ force: true });
          }}
          size="sm"
          type="button"
          variant="outline"
        >
          Refresh details
        </Button>
      ) : null}
      <output
        aria-live="polite"
        className="text-muted-foreground text-sm"
        data-testid="youtube-lookup-status"
      >
        {lookup.statusText}
      </output>
    </div>
  );
}

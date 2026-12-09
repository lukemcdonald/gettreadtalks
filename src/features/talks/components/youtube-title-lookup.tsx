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

export function useYouTubeTitleLookup(form: UseFormReturn<TalkFormData>) {
  const lookedUpUrl = useRef<string | null>(null);
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const mediaUrl = useWatch({ control: form.control, name: 'mediaUrl' });
  const currentUrl = mediaUrl.trim();
  const current = lookup?.url === currentUrl ? lookup : null;

  function setTitle(title: string) {
    form.setValue('title', title, { shouldDirty: true, shouldValidate: true });
  }

  function applyFoundTitle(title: string, url: string) {
    const typedTitle = form.getValues('title').trim();
    // isDirty resets when typed text is cleared, so isTouched also counts.
    const { isDirty, isTouched } = form.getFieldState('title');

    if (!(typedTitle || isDirty || isTouched)) {
      setTitle(title);
      setLookup(null);
    } else if (typedTitle === title) {
      setLookup({ kind: 'matches', url });
    } else {
      setLookup({ kind: 'suggested', title, url });
    }
  }

  function shouldSkipLookUp(url: string, force: boolean) {
    if (!isYouTubeUrl(url)) {
      return true;
    }
    if (lookup?.kind === 'loading' && lookup.url === url) {
      return true;
    }

    return !force && url === lookedUpUrl.current;
  }

  async function lookUp({ force = false } = {}) {
    const url = form.getValues('mediaUrl').trim();

    if (shouldSkipLookUp(url, force)) {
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
    handleUseSuggestion: () => {
      if (current?.kind === 'suggested') {
        setTitle(current.title);
      }

      setLookup(null);
    },
    isLoading: current?.kind === 'loading',
    lookUp,
    statusText: getLookupStatusText(current),
    suggestedTitle: current?.kind === 'suggested' ? current.title : null,
  };
}

type YouTubeTitleLookup = ReturnType<typeof useYouTubeTitleLookup>;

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

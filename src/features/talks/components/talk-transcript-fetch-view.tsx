'use client';

import type { TalkTranscriptFetch as TranscriptFetch } from '@/features/talks/types';

import { useState } from 'react';

import { Button, ConfirmDialog, Field } from '@/components/ui';
import { hasTalkTranscriptSource } from '@/convex/lib/videoUrl';
import { isTranscriptFetchAwaitingConfirmation } from '@/convex/model/talks/generation/status';
import { NO_TRANSCRIPT_SOURCE_MESSAGE } from '@/convex/model/talks/summary/prompt';
import { formatTranscriptFetchFailure } from '@/features/talks/utils';
import { formatErrorMessage } from '@/services/errors';

// fallow-ignore-next-line complexity
function getTranscriptFetchStatusText(
  fetch: TranscriptFetch | null,
  hasTranscript: boolean
) {
  if (fetch?.status === 'pending') {
    return 'Fetching...';
  }

  if (fetch?.status === 'failed') {
    const detail = formatTranscriptFetchFailure(fetch);

    if (isTranscriptFetchAwaitingConfirmation(fetch) && detail) {
      return detail;
    }

    return detail ? `Failed. ${detail}` : 'Failed';
  }

  return hasTranscript ? 'Saved' : 'None';
}

interface TalkTranscriptFetchViewProps {
  canFetch: boolean;
  error: Error | null;
  fetch: TranscriptFetch | null;
  hasTranscript: boolean;
  mediaUrl: string;
  onRefetch: () => void;
}

// fallow-ignore-next-line complexity
function TalkTranscriptFetchControls({
  canFetch,
  error,
  fetch,
  hasTranscript,
  onRefetch,
}: Omit<TalkTranscriptFetchViewProps, 'mediaUrl'>) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const saved = hasTranscript || fetch?.status === 'success';
  const statusText = getTranscriptFetchStatusText(fetch, saved);
  const awaitingConfirmation = isTranscriptFetchAwaitingConfirmation(fetch);

  return (
    <Field>
      <div className="flex w-full flex-wrap items-center gap-2">
        <p
          aria-live="polite"
          className="text-muted-foreground text-sm"
          data-testid="transcript-status"
        >
          {statusText}
        </p>
        {saved && !awaitingConfirmation ? (
          <Button
            disabled={!canFetch}
            onClick={() => {
              setConfirmOpen(true);
            }}
            size="sm"
            type="button"
            variant="ghost"
          >
            Fetch again
          </Button>
        ) : null}
      </div>
      {error ? (
        <p className="text-destructive text-sm" role="alert">
          {formatErrorMessage(error)}
        </p>
      ) : null}
      {awaitingConfirmation ? (
        <p
          className="text-muted-foreground text-sm"
          data-testid="transcript-local-hint"
        >
          Or transcribe it locally for free and paste the result into the
          transcript editor.
        </p>
      ) : null}
      <ConfirmDialog
        confirmLabel="Re-fetch"
        description="This replaces the saved transcript, including any edits. Hand-edited studies are left as they are."
        onConfirm={() => {
          setConfirmOpen(false);
          onRefetch();
        }}
        onOpenChange={setConfirmOpen}
        open={confirmOpen}
        title="Fetch this transcript again?"
      />
    </Field>
  );
}

export function TalkTranscriptFetchView({
  mediaUrl,
  ...delegated
}: TalkTranscriptFetchViewProps) {
  if (!hasTalkTranscriptSource(mediaUrl)) {
    return (
      <Field>
        <p
          className="text-muted-foreground text-sm"
          data-testid="transcript-status"
        >
          {NO_TRANSCRIPT_SOURCE_MESSAGE}
        </p>
      </Field>
    );
  }

  return <TalkTranscriptFetchControls {...delegated} />;
}

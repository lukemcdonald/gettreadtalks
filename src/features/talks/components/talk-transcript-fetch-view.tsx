'use client';

import type { TalkTranscriptFetch as TranscriptFetch } from '@/features/talks/types';

import { useState } from 'react';

import { Button, ConfirmDialog, Field, FieldLabel } from '@/components/ui';
import { NO_TRANSCRIPT_SOURCE_MESSAGE } from '@/convex/model/talks/summary/prompt';
import {
  formatTranscriptFetchFailure,
  hasTalkTranscriptSource,
  isTranscriptFetchAwaitingConfirmation,
} from '@/features/talks/utils';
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

function RefetchTranscriptDialog({
  onConfirm,
  onOpenChange,
  open,
}: {
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  return (
    <ConfirmDialog
      confirmLabel="Re-fetch"
      description="This replaces the saved transcript, including any edits. Hand-edited studies are left as they are."
      onConfirm={onConfirm}
      onOpenChange={onOpenChange}
      open={open}
      title="Fetch this transcript again?"
    />
  );
}

interface TalkTranscriptFetchViewProps {
  /** False while a fetch is running, cooling down, or unsupported. */
  canFetch: boolean;
  error: Error | null;
  /** The latest fetch run, or `null` when none has started. */
  fetch: TranscriptFetch | null;
  hasTranscript: boolean;
  mediaUrl: string;
  onRefetch: () => void;
  showLabel?: boolean;
}

// fallow-ignore-next-line complexity
function TalkTranscriptFetchControls({
  canFetch,
  error,
  fetch,
  hasTranscript,
  onRefetch,
  showLabel,
}: Omit<TalkTranscriptFetchViewProps, 'mediaUrl' | 'showLabel'> & {
  showLabel: boolean;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const saved = hasTranscript || fetch?.status === 'success';
  const disabled = !canFetch;
  const statusText = getTranscriptFetchStatusText(fetch, saved);
  const awaitingConfirmation = isTranscriptFetchAwaitingConfirmation(fetch);

  function handleRefetch() {
    setConfirmOpen(true);
  }

  return (
    <Field>
      {showLabel ? <FieldLabel>Transcript</FieldLabel> : null}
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
            disabled={disabled}
            onClick={handleRefetch}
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
      <RefetchTranscriptDialog
        onConfirm={() => {
          setConfirmOpen(false);
          onRefetch();
        }}
        onOpenChange={setConfirmOpen}
        open={confirmOpen}
      />
    </Field>
  );
}

export function TalkTranscriptFetchView({
  mediaUrl,
  showLabel = true,
  ...delegated
}: TalkTranscriptFetchViewProps) {
  if (!hasTalkTranscriptSource(mediaUrl)) {
    return (
      <Field>
        {showLabel ? <FieldLabel>Transcript</FieldLabel> : null}
        <p
          className="text-muted-foreground text-sm"
          data-testid="transcript-status"
        >
          {NO_TRANSCRIPT_SOURCE_MESSAGE}
        </p>
      </Field>
    );
  }

  return <TalkTranscriptFetchControls showLabel={showLabel} {...delegated} />;
}

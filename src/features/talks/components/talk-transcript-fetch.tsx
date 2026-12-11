'use client';

import type {
  TalkId,
  TalkTranscriptFetch as TranscriptFetch,
} from '@/features/talks/types';

import { useState } from 'react';

import { Button, ConfirmDialog, Field, FieldLabel } from '@/components/ui';
import { NO_TRANSCRIPT_SOURCE_MESSAGE } from '@/convex/model/talks/summary/prompt';
import { useTalkTranscriptFetchActions } from '@/features/talks/components/use-talk-transcript-fetch-actions';
import {
  formatTranscriptFetchFailure,
  formatTranscriptGenerateLabel,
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
      description="This replaces the saved transcript, including any edits. Published or hand-edited studies are left as they are."
      onConfirm={onConfirm}
      onOpenChange={onOpenChange}
      open={open}
      title="Fetch this transcript again?"
    />
  );
}

// fallow-ignore-next-line complexity
function TalkTranscriptFetchControls({
  hasTranscript,
  showLabel,
  talkId,
}: {
  hasTranscript: boolean;
  showLabel: boolean;
  talkId: TalkId;
}) {
  const { canFetch, confirmCost, error, fetch, startFetch, startRefetch } =
    useTalkTranscriptFetchActions(talkId);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const saved = hasTranscript || fetch?.status === 'success';
  const disabled = !canFetch;
  const statusText = getTranscriptFetchStatusText(fetch, saved);
  const awaitingConfirmation = isTranscriptFetchAwaitingConfirmation(fetch);

  function handleGet() {
    startFetch();
  }

  function handleRefetch() {
    setConfirmOpen(true);
  }

  function handleGenerate() {
    confirmCost(saved);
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
        {awaitingConfirmation ? (
          <Button
            data-testid="generate-transcript"
            disabled={disabled}
            onClick={handleGenerate}
            size="sm"
            type="button"
            variant="outline"
          >
            {formatTranscriptGenerateLabel(fetch?.cost)}
          </Button>
        ) : null}
        {saved || awaitingConfirmation ? null : (
          <Button
            data-testid="get-transcript"
            disabled={disabled}
            onClick={handleGet}
            size="sm"
            type="button"
            variant="outline"
          >
            Get
          </Button>
        )}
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
          startRefetch();
        }}
        onOpenChange={setConfirmOpen}
        open={confirmOpen}
      />
    </Field>
  );
}

export function TalkTranscriptFetch({
  hasTranscript,
  mediaUrl,
  showLabel = true,
  talkId,
}: {
  hasTranscript: boolean;
  mediaUrl: string;
  showLabel?: boolean;
  talkId: TalkId;
}) {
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

  return (
    <TalkTranscriptFetchControls
      hasTranscript={hasTranscript}
      showLabel={showLabel}
      talkId={talkId}
    />
  );
}

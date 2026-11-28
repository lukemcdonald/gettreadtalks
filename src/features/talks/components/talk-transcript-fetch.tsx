'use client';

import type {
  TalkId,
  TalkTranscriptFetch as TranscriptFetch,
} from '@/features/talks/types';

import { useQuery } from 'convex/react';
import { useEffect, useState } from 'react';

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
  Button,
  Field,
  FieldLabel,
} from '@/components/ui';
import { api } from '@/convex/_generated/api';
import { NO_TRANSCRIPT_SOURCE_MESSAGE } from '@/convex/model/talks/summary/prompt';
import {
  clearCreatedTalkTranscriptFetch,
  formatTranscriptFetchFailure,
  formatTranscriptGenerateLabel,
  hasCreatedTalkTranscriptFetch,
  hasTalkTranscriptSource,
  isTranscriptFetchAwaitingConfirmation,
  isTranscriptFetchCoolingDown,
  isTranscriptSourceUnsupported,
  shouldAutoFetchTalkTranscript,
} from '@/features/talks/utils';
import { useMutation } from '@/hooks';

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
    <AlertDialog onOpenChange={onOpenChange} open={open}>
      <AlertDialogPopup>
        <AlertDialogHeader>
          <AlertDialogTitle>Fetch this transcript again?</AlertDialogTitle>
          <AlertDialogDescription>
            This replaces the saved transcript, including any edits. Published
            or hand-edited studies are left as they are.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" />}>
            Cancel
          </AlertDialogClose>
          <AlertDialogClose onClick={onConfirm} render={<Button />}>
            Re-fetch
          </AlertDialogClose>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}

// fallow-ignore-next-line complexity
function TalkTranscriptFetchControls({
  hasTranscript,
  mediaUrl,
  showLabel,
  talkId,
}: {
  hasTranscript: boolean;
  mediaUrl: string;
  showLabel: boolean;
  talkId: TalkId;
}) {
  const liveFetch = useQuery(api.talks.getTalkTranscriptFetch, { talkId });
  const { isLoading, mutate } = useMutation(
    api.talks.createTalkTranscriptFetch
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const fetch = liveFetch ?? null;
  const saved = hasTranscript || fetch?.status === 'success';
  const coolingDown = isTranscriptFetchCoolingDown(fetch, now);
  const disabled =
    isLoading ||
    fetch?.status === 'pending' ||
    coolingDown ||
    isTranscriptSourceUnsupported(fetch);
  const statusText = getTranscriptFetchStatusText(fetch, saved);
  const awaitingConfirmation = isTranscriptFetchAwaitingConfirmation(fetch);

  useEffect(() => {
    if (!fetch?.retryAfter || fetch.retryAfter <= Date.now()) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setNow(Date.now());
    }, fetch.retryAfter - Date.now());

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [fetch?.retryAfter]);

  useEffect(() => {
    if (isLoading) {
      return;
    }

    if (
      !shouldAutoFetchTalkTranscript({
        autoFetch: hasCreatedTalkTranscriptFetch(talkId),
        fetch: liveFetch,
        hasTranscript: saved,
        mediaUrl,
      })
    ) {
      return;
    }

    clearCreatedTalkTranscriptFetch(talkId);
    mutate({ confirmRefetch: false, talkId });
  }, [isLoading, liveFetch, mediaUrl, mutate, saved, talkId]);

  function handleGet() {
    mutate({ confirmRefetch: false, talkId });
  }

  function handleRefetch() {
    setConfirmOpen(true);
  }

  // The button names the cost, so clicking it is the confirmation.
  function handleGenerate() {
    mutate({ confirmCost: true, confirmRefetch: saved, talkId });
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
            Re-fetch
          </Button>
        ) : null}
      </div>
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
          mutate({ confirmRefetch: true, talkId });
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
      mediaUrl={mediaUrl}
      showLabel={showLabel}
      talkId={talkId}
    />
  );
}

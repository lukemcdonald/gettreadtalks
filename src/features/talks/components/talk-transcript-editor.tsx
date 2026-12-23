'use client';

import { Textarea } from '@/components/ui';
import { formatErrorMessage } from '@/services/errors';

/** Transcript text with the unsaved draft held by the editor; the editor's Save writes it. */
export function TalkTranscriptEditor({
  draft,
  error,
  isSaving,
  onDraftChange,
  transcript,
}: {
  draft: string | undefined;
  error: Error | null;
  isSaving: boolean;
  onDraftChange: (draft: string) => void;
  /** The saved transcript text, `undefined` while it loads. */
  transcript: { text: string } | null | undefined;
}) {
  const transcriptLoaded = transcript !== undefined;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
      <Textarea
        aria-label="Transcript"
        className="grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-1 [&_[data-slot=textarea]]:max-h-[25rem] [&_[data-slot=textarea]]:min-h-[25rem] [&_[data-slot=textarea]]:min-w-0 [&_[data-slot=textarea]]:overflow-y-auto"
        data-testid="talk-transcript"
        disabled={!transcriptLoaded || isSaving}
        onChange={(event) => {
          onDraftChange(event.target.value);
        }}
        value={draft ?? transcript?.text ?? ''}
      />
      {error ? (
        <p className="text-destructive text-sm">{formatErrorMessage(error)}</p>
      ) : null}
    </div>
  );
}

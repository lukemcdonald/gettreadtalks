'use client';

import type { ReactNode } from 'react';

import { Badge } from '@/components/ui';
import { TalkTranscriptEditor } from '@/features/talks/components/talk-transcript-editor';
import { hasTalkTranscriptSource } from '@/features/talks/utils';

export function EditTalkTranscriptPanel({
  draft,
  error,
  isSaving,
  onDraftChange,
  savedMediaUrl,
  transcript,
  transcriptText,
}: {
  draft: string | undefined;
  error: Error | null;
  isSaving: boolean;
  onDraftChange: (draft: string) => void;
  savedMediaUrl: string;
  /** Whether the talk has a saved transcript, `undefined` while it loads. */
  transcript: unknown;
  transcriptText: { text: string } | null | undefined;
}) {
  return (
    <div
      className="flex flex-col gap-4"
      data-testid="edit-talk-transcript-panel"
    >
      {transcript || hasTalkTranscriptSource(savedMediaUrl) ? (
        <TalkTranscriptEditor
          draft={draft}
          error={error}
          isSaving={isSaving}
          onDraftChange={onDraftChange}
          transcript={transcriptText}
        />
      ) : null}
    </div>
  );
}

export function TalkTranscriptSection({
  fetchControls,
  mediaUrl,
  savedMediaUrl,
}: {
  /** Fetch controls for the saved media URL, shown while it is unchanged. */
  fetchControls: ReactNode;
  mediaUrl: string;
  savedMediaUrl: string;
}) {
  return (
    <section aria-label="Transcript" className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-sm font-medium">
        Transcript <Badge variant="outline">Private</Badge>
      </h2>
      <p className="text-muted-foreground text-sm">
        Only used to generate the summary and study.
      </p>
      {mediaUrl.trim() === savedMediaUrl.trim() ? (
        fetchControls
      ) : (
        <p className="text-muted-foreground text-sm">
          Save the talk before fetching a transcript for the new URL.
        </p>
      )}
    </section>
  );
}

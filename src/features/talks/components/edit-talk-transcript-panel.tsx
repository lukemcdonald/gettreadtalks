'use client';

import type { api } from '@/convex/_generated/api';
import type { FunctionReturnType } from 'convex/server';
import type { ReactNode } from 'react';

import { Badge } from '@/components/ui';
import { hasTalkTranscriptSource } from '@/features/talks/utils';

export function EditTalkTranscriptPanel({
  editor,
  savedMediaUrl,
  transcript,
}: {
  /** The transcript editor, mounted only when there is a transcript or a source to fetch one from. */
  editor: ReactNode;
  savedMediaUrl: string;
  transcript:
    | FunctionReturnType<typeof api.talks.getTalkTranscript>
    | undefined;
}) {
  return (
    <div
      className="flex flex-col gap-4"
      data-testid="edit-talk-transcript-panel"
    >
      {transcript || hasTalkTranscriptSource(savedMediaUrl) ? editor : null}
    </div>
  );
}

export function TalkTranscriptSection({
  fetchControls,
  mediaUrl,
  savedMediaUrl,
}: {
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

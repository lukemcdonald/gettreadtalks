'use client';

import type { TalkId } from '@/features/talks/types';

import { useQuery } from 'convex/react';

import { Badge } from '@/components/ui';
import { api } from '@/convex/_generated/api';
import { TalkTranscriptEditor } from '@/features/talks/components/talk-transcript-editor';
import { TalkTranscriptFetch } from '@/features/talks/components/talk-transcript-fetch';
import { hasTalkTranscriptSource } from '@/features/talks/utils';

export function EditTalkTranscriptPanel({
  draft,
  error,
  isSaving,
  onDraftChange,
  savedMediaUrl,
  talkId,
}: {
  draft: string | undefined;
  error: Error | null;
  isSaving: boolean;
  onDraftChange: (draft: string) => void;
  savedMediaUrl: string;
  talkId: TalkId;
}) {
  const transcript = useQuery(api.talks.getTalkTranscript, { talkId });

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
          talkId={talkId}
        />
      ) : null}
    </div>
  );
}

/** The Transcript tab's sidebar section: it is private, and fetched here. */
export function TalkTranscriptSection({
  mediaUrl,
  savedMediaUrl,
  talkId,
}: {
  mediaUrl: string;
  savedMediaUrl: string;
  talkId: TalkId;
}) {
  const transcript = useQuery(api.talks.getTalkTranscript, { talkId });

  return (
    <section aria-label="Transcript" className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-sm font-medium">
        Transcript <Badge variant="outline">Private</Badge>
      </h2>
      <p className="text-muted-foreground text-sm">
        Only used to generate the summary and study.
      </p>
      {mediaUrl.trim() === savedMediaUrl.trim() ? (
        <TalkTranscriptFetch
          hasTranscript={Boolean(transcript)}
          mediaUrl={savedMediaUrl}
          showLabel={false}
          talkId={talkId}
        />
      ) : (
        <p className="text-muted-foreground text-sm">
          Save the talk before fetching a transcript for the new URL.
        </p>
      )}
    </section>
  );
}

'use client';

import type { TalkId } from '@/features/talks/types';

import { useQuery } from 'convex/react';

import { api } from '@/convex/_generated/api';
import { TalkTranscriptEditor } from '@/features/talks/components/talk-transcript-editor';
import { TalkTranscriptFetch } from '@/features/talks/components/talk-transcript-fetch';
import { hasTalkTranscriptSource } from '@/features/talks/utils';

export function EditTalkTranscriptPanel({
  draft,
  error,
  isSaving,
  mediaUrl,
  onDraftChange,
  savedMediaUrl,
  talkId,
}: {
  draft: string | undefined;
  error: Error | null;
  isSaving: boolean;
  mediaUrl: string;
  onDraftChange: (draft: string) => void;
  savedMediaUrl: string;
  talkId: TalkId;
}) {
  const transcript = useQuery(api.talks.getTalkTranscript, { talkId });
  const hasTranscript = Boolean(transcript);
  const urlChanged = mediaUrl.trim() !== savedMediaUrl.trim();

  return (
    <div
      className="flex flex-col gap-4"
      data-testid="edit-talk-transcript-panel"
    >
      <p className="text-muted-foreground text-sm">
        The transcript is private and only used to generate the summary and
        study.
      </p>
      {urlChanged ? (
        <p className="text-muted-foreground text-sm">
          Save the talk before fetching a transcript for the new URL.
        </p>
      ) : (
        <TalkTranscriptFetch
          hasTranscript={hasTranscript}
          mediaUrl={savedMediaUrl}
          showLabel={false}
          talkId={talkId}
        />
      )}
      {hasTranscript || hasTalkTranscriptSource(savedMediaUrl) ? (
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

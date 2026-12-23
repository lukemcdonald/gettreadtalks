'use client';

import type { TalkEditorProps } from '@/features/talks/components/talk-editor';

import { useQuery } from 'convex/react';
import { useSearchParams } from 'next/navigation';

import { api } from '@/convex/_generated/api';
import { TalkEditor } from '@/features/talks/components/talk-editor';
import { TalkTranscriptFetch } from '@/features/talks/components/talk-transcript-fetch';
import { useTalkTranscriptFetchActions } from '@/features/talks/components/use-talk-transcript-fetch-actions';
import { getEditTalkTab } from '@/features/talks/utils';
import { useMutation } from '@/hooks';

/** Wires the talk editor to its live Convex reads and writes. */
export function TalkEditorContainer({
  talk,
  ...delegated
}: Omit<TalkEditorProps, 'live' | 'transcriptFetchControls'>) {
  const talkId = talk._id;
  // The transcript text is large, so it loads only on the Transcript tab.
  const isTranscriptTab =
    getEditTalkTab(useSearchParams().get('tab')) === 'transcript';
  const liveTalk = useQuery(api.talks.getTalk, { id: talkId });
  const transcript = useQuery(api.talks.getTalkTranscript, { talkId });
  const transcriptText = useQuery(
    api.talks.getTalkTranscriptText,
    isTranscriptTab ? { talkId } : 'skip'
  );
  const study = useQuery(api.talkFeatures.getTalkFeature, {
    kind: 'study',
    talkId,
  });
  const studyProgress = useQuery(api.talkFeatures.getTalkFeatureProgress, {
    kind: 'study',
    talkId,
  });
  const transcriptFetch = useTalkTranscriptFetchActions(talkId);
  const start = useMutation(api.talks.startTalkGeneration);
  const cancel = useMutation(api.talks.cancelTalkGeneration);
  const updateTranscript = useMutation(api.talks.updateTalkTranscript);

  return (
    <TalkEditor
      {...delegated}
      live={{
        generation: {
          cancel: () => {
            cancel.mutate({ talkId });
          },
          cancelError: cancel.error,
          isPending: start.isLoading || cancel.isLoading,
          start: () => {
            start.mutate({ talkId });
          },
          startError: start.error,
        },
        study,
        studyProgress,
        talk: liveTalk,
        transcript,
        transcriptFetch,
        transcriptText,
        updateTranscript: {
          error: updateTranscript.error,
          save: updateTranscript.mutateAsync,
        },
      }}
      talk={talk}
      transcriptFetchControls={
        <TalkTranscriptFetch
          hasTranscript={Boolean(transcript)}
          mediaUrl={talk.mediaUrl}
          showLabel={false}
          talkId={talkId}
        />
      }
    />
  );
}

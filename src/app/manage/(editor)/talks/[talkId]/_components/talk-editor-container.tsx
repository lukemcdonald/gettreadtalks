'use client';

import type { TalkEditorProps } from '@/features/talks/components/talk-editor';
import type { TalkTranscriptDraft } from '@/features/talks/components/talk-transcript-editor';
import type { TalkId } from '@/features/talks/types';

import { useAction, useQuery } from 'convex/react';

import { api } from '@/convex/_generated/api';
import { TalkEditor } from '@/features/talks/components/talk-editor';
import { TalkTranscriptEditor } from '@/features/talks/components/talk-transcript-editor';
import { TalkTranscriptFetch } from '@/features/talks/components/talk-transcript-fetch';
import { useTalkTranscriptFetchActions } from '@/features/talks/components/use-talk-transcript-fetch-actions';
import { useMutation } from '@/hooks';

export function TalkEditorContainer({
  talk: loadedTalk,
  ...delegated
}: Omit<
  TalkEditorProps,
  | 'fetchRepeatTalk'
  | 'live'
  | 'renderTranscriptEditor'
  | 'transcriptFetchControls'
>) {
  const talkId = loadedTalk._id;
  const liveTalk = useQuery(api.talks.getTalk, { id: talkId });
  const liveTopics = useQuery(api.talks.listTalkTopics, { talkId });
  const talk =
    liveTalk && liveTopics
      ? { ...liveTalk, topicIds: liveTopics.map((topic) => topic._id) }
      : loadedTalk;
  const transcript = useQuery(api.talks.getTalkTranscript, { talkId });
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
  const fetchRepeatTalk = useAction(api.talks.fetchRepeatTalk);
  const updateTranscript = useMutation(api.talks.updateTalkTranscript);

  return (
    <TalkEditor
      {...delegated}
      fetchRepeatTalk={fetchRepeatTalk}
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
        updateTranscript: {
          error: updateTranscript.error,
          save: updateTranscript.mutateAsync,
        },
      }}
      renderTranscriptEditor={(draft) => (
        <TalkTranscriptTextEditor {...draft} talkId={talkId} />
      )}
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

/** The transcript text is large, so it loads only while the editor is mounted on the Transcript tab. */
function TalkTranscriptTextEditor({
  talkId,
  ...delegated
}: TalkTranscriptDraft & { talkId: TalkId }) {
  const transcript = useQuery(api.talks.getTalkTranscriptText, { talkId });

  return <TalkTranscriptEditor {...delegated} transcript={transcript} />;
}

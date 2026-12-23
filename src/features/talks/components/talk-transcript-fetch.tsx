'use client';

import type { TalkId } from '@/features/talks/types';
import type { ComponentProps } from 'react';

import { TalkTranscriptFetchView } from '@/features/talks/components/talk-transcript-fetch-view';
import { useTalkTranscriptFetchActions } from '@/features/talks/components/use-talk-transcript-fetch-actions';

type TalkTranscriptFetchProps = Pick<
  ComponentProps<typeof TalkTranscriptFetchView>,
  'hasTranscript' | 'mediaUrl' | 'showLabel'
> & {
  talkId: TalkId;
};

export function TalkTranscriptFetch({
  talkId,
  ...delegated
}: TalkTranscriptFetchProps) {
  const { canFetch, error, fetch, startRefetch } =
    useTalkTranscriptFetchActions(talkId);

  return (
    <TalkTranscriptFetchView
      canFetch={canFetch}
      error={error}
      fetch={fetch}
      onRefetch={startRefetch}
      {...delegated}
    />
  );
}

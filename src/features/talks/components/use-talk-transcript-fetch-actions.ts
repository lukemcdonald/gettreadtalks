'use client';

import type { TalkId } from '@/features/talks/types';

import { useQuery } from 'convex/react';
import { useEffect, useState } from 'react';

import { api } from '@/convex/_generated/api';
import {
  isTranscriptFetchCoolingDown,
  isTranscriptSourceUnsupported,
} from '@/features/talks/utils';
import { useMutation } from '@/hooks';

/** Live transcript fetch state plus the actions that start a fetch; shared by the checklist and the Transcript tab. */
export function useTalkTranscriptFetchActions(talkId: TalkId) {
  const liveFetch = useQuery(api.talks.getTalkTranscriptFetch, { talkId });
  const { isLoading, mutate } = useMutation(
    api.talks.createTalkTranscriptFetch
  );
  const [now, setNow] = useState(() => Date.now());
  const fetch = liveFetch ?? null;
  const canFetch =
    !isLoading &&
    fetch?.status !== 'pending' &&
    !isTranscriptFetchCoolingDown(fetch, now) &&
    !isTranscriptSourceUnsupported(fetch);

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

  return {
    canFetch,
    confirmCost: (hasTranscript: boolean) => {
      mutate({ confirmCost: true, confirmRefetch: hasTranscript, talkId });
    },
    fetch,
    get: () => {
      mutate({ confirmRefetch: false, talkId });
    },
    isLoaded: liveFetch !== undefined,
    refetch: () => {
      mutate({ confirmRefetch: true, talkId });
    },
  };
}

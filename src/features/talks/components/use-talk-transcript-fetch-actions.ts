'use client';

import type { TalkId } from '@/features/talks/types';

import { useQuery } from 'convex/react';
import { useEffect, useState } from 'react';

import { api } from '@/convex/_generated/api';
import { isTranscriptSourceUnsupported } from '@/convex/model/talks/generation/status';
import { isTranscriptFetchCoolingDown } from '@/features/talks/utils';
import { useMutation } from '@/hooks';

const MAX_TIMEOUT_MS = 2_147_483_647;

export function useTalkTranscriptFetchActions(talkId: TalkId) {
  const liveFetch = useQuery(api.talks.getTalkTranscriptFetch, { talkId });
  const { error, isLoading, mutate } = useMutation(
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
    const retryAfter = fetch?.retryAfter;

    if (!retryAfter || retryAfter <= Date.now()) {
      return;
    }

    let timeoutId = 0;

    // Timers cap at 2^31 - 1 ms (about 24.8 days), so a longer wait re-arms.
    function wait(until: number) {
      timeoutId = window.setTimeout(
        () => {
          if (until > Date.now()) {
            wait(until);
          } else {
            setNow(Date.now());
          }
        },
        Math.min(until - Date.now(), MAX_TIMEOUT_MS)
      );
    }

    wait(retryAfter);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [fetch?.retryAfter]);

  return {
    canFetch,
    confirmCost: (hasTranscript: boolean) => {
      mutate({ confirmCost: true, confirmRefetch: hasTranscript, talkId });
    },
    error,
    fetch,
    isLoaded: liveFetch !== undefined,
    startFetch: () => {
      mutate({ confirmRefetch: false, talkId });
    },
    startRefetch: () => {
      mutate({ confirmRefetch: true, talkId });
    },
  };
}

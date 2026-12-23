import type { TalkId } from '@/features/talks/types';
import type { ConvexReactClient } from 'convex/react';
import type { ReactNode } from 'react';

import { ConvexProvider } from 'convex/react';
import { afterEach, vi } from 'vitest';

import { act, describe, expect, it, renderHook } from '@/test';

import { useTalkTranscriptFetchActions } from './use-talk-transcript-fetch-actions';

const TALK_ID = 'talks:1' as TalkId;

/** A Convex client whose every query returns `fetchRun`. */
function createClient(fetchRun: unknown) {
  return {
    mutation: () => Promise.resolve(null),
    watchQuery: () => ({
      localQueryResult: () => fetchRun,
      onUpdate: () => () => {},
    }),
  } as unknown as ConvexReactClient;
}

function renderActions(fetchRun: unknown) {
  const client = createClient(fetchRun);

  function wrapper({ children }: { children: ReactNode }) {
    return <ConvexProvider client={client}>{children}</ConvexProvider>;
  }

  return renderHook(() => useTalkTranscriptFetchActions(TALK_ID), {
    wrapper,
  });
}

describe('useTalkTranscriptFetchActions', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows a fetch when there is no run', () => {
    const { result } = renderActions(null);

    expect(result.current.canFetch).toBe(true);
    expect(result.current.isLoaded).toBe(true);
  });

  it('blocks a fetch while a failed run is over budget', () => {
    const { result } = renderActions({
      retryAfter: Date.now() + 60_000,
      status: 'failed',
    });

    expect(result.current.canFetch).toBe(false);
  });

  it('allows a fetch again once the retry time passes', () => {
    vi.useFakeTimers();

    const { result } = renderActions({
      retryAfter: Date.now() + 60_000,
      status: 'failed',
    });

    expect(result.current.canFetch).toBe(false);

    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(result.current.canFetch).toBe(true);
  });

  it('blocks a fetch while a run is pending', () => {
    const { result } = renderActions({ status: 'pending' });

    expect(result.current.canFetch).toBe(false);
  });
});

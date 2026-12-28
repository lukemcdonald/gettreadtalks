import type { TalkId } from '@/features/talks/types';
import type { ConvexReactClient } from 'convex/react';
import type { ReactNode } from 'react';

import { ConvexProvider } from 'convex/react';

import { act, renderHook } from '@/test';

import { useTalkTranscriptFetchActions } from './use-talk-transcript-fetch-actions';

const TALK_ID = 'talks:1' as TalkId;

type Actions = ReturnType<typeof useTalkTranscriptFetchActions>;

function createClient(fetchRun: unknown, mutations: unknown[] = []) {
  return {
    mutation: (_reference: unknown, args: unknown) => {
      mutations.push(args);
      return Promise.resolve(null);
    },
    watchQuery: () => ({
      localQueryResult: () => fetchRun,
      onUpdate: () => () => {},
    }),
  } as unknown as ConvexReactClient;
}

function renderActions(fetchRun: unknown, mutations?: unknown[]) {
  const client = createClient(fetchRun, mutations);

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

  it('blocks a fetch while over budget and allows it once the retry time passes', () => {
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

  it.each([
    {
      action: 'startFetch',
      expected: { confirmRefetch: false, talkId: TALK_ID },
      run: (actions: Actions) => actions.startFetch(),
    },
    {
      action: 'startRefetch',
      expected: { confirmRefetch: true, talkId: TALK_ID },
      run: (actions: Actions) => actions.startRefetch(),
    },
    {
      action: 'confirmCost without a transcript',
      expected: { confirmCost: true, confirmRefetch: false, talkId: TALK_ID },
      run: (actions: Actions) => actions.confirmCost(false),
    },
    {
      action: 'confirmCost over a transcript',
      expected: { confirmCost: true, confirmRefetch: true, talkId: TALK_ID },
      run: (actions: Actions) => actions.confirmCost(true),
    },
  ])(
    '$action asks the server for the matching consent',
    ({ expected, run }) => {
      const mutations: unknown[] = [];
      const { result } = renderActions(null, mutations);

      act(() => {
        run(result.current);
      });

      expect(mutations).toEqual([expected]);
    }
  );

  it('allows a fetch after a failure with no retry time', () => {
    const { result } = renderActions({ status: 'failed' });

    expect(result.current.canFetch).toBe(true);
  });

  it('blocks a fetch while a run is pending', () => {
    const { result } = renderActions({ status: 'pending' });

    expect(result.current.canFetch).toBe(false);
  });
});

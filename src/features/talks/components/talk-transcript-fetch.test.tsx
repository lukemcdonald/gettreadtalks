/// <reference types="vitest/globals" />

import type { TalkId, TalkTranscriptFetch } from '@/features/talks/types';

import { describe, expect, it, render, screen } from '@/test';

import { TalkTranscriptFetch as TranscriptFetchRow } from './talk-transcript-fetch';

const { fetchRun, mutate } = vi.hoisted(() => ({
  fetchRun: { current: null as unknown },
  mutate: vi.fn(),
}));

vi.mock('convex/react', () => ({
  useQuery: () => fetchRun.current,
}));

vi.mock('@/hooks', () => ({
  useMutation: () => ({ isLoading: false, mutate }),
}));

const talkId = 'talks:no-captions' as TalkId;
const creditsResetAt = Date.UTC(2026, 11, 1, 12);

function renderRow(run: Partial<TalkTranscriptFetch>, hasTranscript = false) {
  fetchRun.current = {
    _creationTime: 0,
    _id: 'talkTranscriptFetches:1',
    checkedAt: 0,
    status: 'failed',
    talkId,
    ...run,
  };
  mutate.mockClear();

  return render(
    <TranscriptFetchRow
      hasTranscript={hasTranscript}
      mediaUrl="https://example.com/talk.mp3"
      talkId={talkId}
    />
  );
}

const needsConfirmation = {
  cost: {
    creditsLeft: 100,
    creditsResetAt,
    durationSeconds: 2520,
    estimatedCredits: 42,
  },
  errorCode: 'NEEDS_CONFIRMATION',
  message: 'Needs confirmation.',
} as const;

describe('TalkTranscriptFetch', () => {
  it('shows the cost and the local hint, not a failure, while waiting for confirmation', () => {
    renderRow(needsConfirmation);

    expect(screen.getByTestId('transcript-status')).not.toHaveTextContent(
      'Failed'
    );
    expect(screen.getByTestId('transcript-status')).toHaveTextContent(
      /42 credits/u
    );
    expect(screen.getByTestId('transcript-local-hint')).toBeInTheDocument();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('disables Fetch again while over budget', () => {
    vi.useFakeTimers({ now: creditsResetAt - 60_000, toFake: ['Date'] });
    renderRow(
      {
        cost: { creditsLeft: 30, creditsResetAt, estimatedCredits: 84 },
        errorCode: 'OVER_BUDGET',
        message: 'Over budget.',
        retryAfter: creditsResetAt,
      },
      true
    );
    vi.useRealTimers();

    expect(screen.getByRole('button', { name: 'Fetch again' })).toBeDisabled();
  });

  it('confirms before fetching a saved transcript again', async () => {
    const { click } = renderRow({ status: 'success' }, true);

    await click(screen.getByRole('button', { name: 'Fetch again' }));

    expect(mutate).not.toHaveBeenCalled();

    await click(screen.getByRole('button', { name: 'Re-fetch' }));

    expect(mutate).toHaveBeenCalledWith({ confirmRefetch: true, talkId });
  });
});

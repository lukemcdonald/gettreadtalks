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

describe('TalkTranscriptFetch cost confirmation', () => {
  it('offers Generate with the estimate and the local hint, not a failure', async () => {
    const { click } = renderRow(needsConfirmation);

    expect(screen.getByTestId('transcript-status')).not.toHaveTextContent(
      'Failed'
    );
    expect(screen.getByTestId('transcript-local-hint')).toBeInTheDocument();
    expect(screen.queryByTestId('get-transcript')).toBeNull();

    const generate = screen.getByTestId('generate-transcript');

    expect(generate).toHaveAccessibleName(/42 credits/u);
    await click(generate);

    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate).toHaveBeenCalledWith({
      confirmCost: true,
      confirmRefetch: false,
      talkId,
    });
  });

  it('makes Generate the only action when a transcript is saved', async () => {
    const { click } = renderRow(needsConfirmation, true);

    expect(screen.getAllByRole('button')).toHaveLength(1);
    await click(screen.getByTestId('generate-transcript'));

    expect(mutate).toHaveBeenCalledWith({
      confirmCost: true,
      confirmRefetch: true,
      talkId,
    });
  });

  it('offers no Generate when over budget and keeps Get disabled', () => {
    vi.useFakeTimers({ now: creditsResetAt - 60_000, toFake: ['Date'] });
    renderRow({
      cost: { creditsLeft: 30, creditsResetAt, estimatedCredits: 84 },
      errorCode: 'OVER_BUDGET',
      message: 'Over budget.',
      retryAfter: creditsResetAt,
    });
    vi.useRealTimers();

    expect(screen.queryByTestId('generate-transcript')).toBeNull();
    expect(screen.getByTestId('get-transcript')).toBeDisabled();
  });
});

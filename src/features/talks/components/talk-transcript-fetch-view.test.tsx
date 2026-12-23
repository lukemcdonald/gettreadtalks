/// <reference types="vitest/globals" />

import type { TalkId, TalkTranscriptFetch } from '@/features/talks/types';
import type { ComponentProps } from 'react';

import { ConvexError } from 'convex/values';

import { NO_TRANSCRIPT_SOURCE_MESSAGE } from '@/convex/model/talks/summary/prompt';
import { describe, expect, it, render, screen } from '@/test';

import { TalkTranscriptFetchView as TranscriptFetchRow } from './talk-transcript-fetch-view';

type TranscriptFetchRowProps = ComponentProps<typeof TranscriptFetchRow>;

const talkId = 'talks:no-captions' as TalkId;
const creditsResetAt = Date.UTC(2026, 11, 1, 12);

function buildFetch(run: Partial<TalkTranscriptFetch>): TalkTranscriptFetch {
  return {
    _creationTime: 0,
    _id: 'talkTranscriptFetches:1',
    checkedAt: 0,
    status: 'failed',
    talkId,
    ...run,
  } as TalkTranscriptFetch;
}

function renderRow(props: Partial<TranscriptFetchRowProps> = {}) {
  return render(
    <TranscriptFetchRow
      canFetch
      error={null}
      fetch={null}
      hasTranscript={false}
      mediaUrl="https://example.com/talk.mp3"
      onRefetch={vi.fn()}
      {...props}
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

describe('TalkTranscriptFetchView', () => {
  it('says there is no source when the media URL cannot be transcribed', () => {
    renderRow({ mediaUrl: '' });

    expect(screen.getByTestId('transcript-status')).toHaveTextContent(
      NO_TRANSCRIPT_SOURCE_MESSAGE
    );
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('shows the cost and the local hint, not a failure, while waiting for confirmation', () => {
    renderRow({ fetch: buildFetch(needsConfirmation) });

    expect(screen.getByTestId('transcript-status')).not.toHaveTextContent(
      'Failed'
    );
    expect(screen.getByTestId('transcript-status')).toHaveTextContent(
      /42 credits/u
    );
    expect(screen.getByTestId('transcript-local-hint')).toBeInTheDocument();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('shows the fetch as running while it is pending', () => {
    renderRow({ canFetch: false, fetch: buildFetch({ status: 'pending' }) });

    expect(screen.getByTestId('transcript-status')).toHaveTextContent(
      'Fetching...'
    );
  });

  it('shows the error from a failed fetch request', () => {
    renderRow({
      error: new ConvexError({ message: 'Transcript fetch failed to start.' }),
      hasTranscript: true,
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Transcript fetch failed to start.'
    );
  });

  it('disables Fetch again when a fetch cannot start', () => {
    renderRow({ canFetch: false, hasTranscript: true });

    expect(screen.getByRole('button', { name: 'Fetch again' })).toBeDisabled();
  });

  it('confirms before fetching a saved transcript again', async () => {
    const onRefetch = vi.fn();
    const { click } = renderRow({
      fetch: buildFetch({ status: 'success' }),
      hasTranscript: true,
      onRefetch,
    });

    await click(screen.getByRole('button', { name: 'Fetch again' }));

    expect(onRefetch).not.toHaveBeenCalled();

    await click(screen.getByRole('button', { name: 'Re-fetch' }));

    expect(onRefetch).toHaveBeenCalledTimes(1);
  });
});

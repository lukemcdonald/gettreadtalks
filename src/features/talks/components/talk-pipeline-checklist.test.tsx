/// <reference types="vitest/globals" />

import type { TalkId } from '@/features/talks/types';

import { getFunctionName } from 'convex/server';

import { describe, expect, it, render, screen, within } from '@/test';

import { TalkPipelineChecklist } from './talk-pipeline-checklist';

const { createFetch, queryResults } = vi.hoisted(() => ({
  createFetch: vi.fn(),
  queryResults: new Map<string, unknown>(),
}));

vi.mock('convex/react', () => ({
  useAction: () => vi.fn(),
  useMutation: () => createFetch,
  useQuery: (query: Parameters<typeof getFunctionName>[0]) =>
    queryResults.get(getFunctionName(query)),
}));

vi.mock('@/features/talks/actions/update-talks-cache', () => ({
  updateTalksCacheAction: vi.fn(),
}));

const talkId = 'talks:the-cross' as TalkId;

function renderChecklist({
  fetch = null,
  mediaUrl = 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
}: {
  fetch?: Record<string, unknown> | null;
  mediaUrl?: string;
}) {
  queryResults.set('talks:getTalk', {
    _id: talkId,
    mediaUrl,
    status: 'backlog',
    title: 'The Cross',
  });
  queryResults.set('talks:getTalkTranscript', null);
  queryResults.set('talks:getTalkTranscriptFetch', fetch);
  queryResults.set('talkFeatures:getTalkFeatureProgress', null);

  return render(
    <TalkPipelineChecklist
      details={{ hasErrors: false, isDirty: false }}
      isPublishing={false}
      isStudyReviewed={false}
      onPublish={vi.fn()}
      onShowTab={vi.fn()}
      talkId={talkId}
    />
  );
}

describe('TalkPipelineChecklist', () => {
  beforeEach(() => {
    createFetch.mockReset();
    createFetch.mockResolvedValue(null);
  });

  it('puts the cost confirm beside the transcript and runs it', async () => {
    const { click } = renderChecklist({
      fetch: {
        errorCode: 'NEEDS_CONFIRMATION',
        message: 'No captions.',
        status: 'failed',
      },
    });
    const transcript = screen.getByTestId('talk-pipeline-transcript');

    expect(transcript).toHaveAttribute('data-state', 'waiting');

    await click(
      within(transcript).getByRole('button', { name: 'Confirm cost' })
    );

    expect(createFetch).toHaveBeenCalledWith({
      confirmCost: true,
      confirmRefetch: false,
      talkId,
    });
  });

  it('offers a retry beside a failed transcript fetch', async () => {
    const { click } = renderChecklist({
      fetch: { message: 'Service error.', status: 'failed' },
    });
    const transcript = screen.getByTestId('talk-pipeline-transcript');

    await click(within(transcript).getByRole('button', { name: 'Retry' }));

    expect(createFetch).toHaveBeenCalledWith({
      confirmRefetch: false,
      talkId,
    });
  });

  it('reads unavailable for non-YouTube media and points at Publish', () => {
    renderChecklist({
      fetch: {
        errorCode: 'UNSUPPORTED_URL',
        message: 'This media URL is not supported.',
        status: 'failed',
      },
      mediaUrl: 'https://example.com/talk.mp3',
    });

    for (const step of ['transcript', 'summary', 'study']) {
      expect(screen.getByTestId(`talk-pipeline-${step}`)).toHaveAttribute(
        'data-state',
        'unavailable'
      );
    }
    expect(screen.getByTestId('talk-pipeline-transcript')).toHaveTextContent(
      'This media URL is not supported.'
    );
    expect(
      within(screen.getByTestId('talk-pipeline-published')).getByRole(
        'button',
        { name: 'Publish' }
      )
    ).toBeInTheDocument();
  });
});

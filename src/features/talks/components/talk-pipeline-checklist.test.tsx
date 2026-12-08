/// <reference types="vitest/globals" />

import type { TalkId } from '@/features/talks/types';

import { getFunctionName } from 'convex/server';

import { describe, expect, it, render, screen, within } from '@/test';

import { TalkPipelineChecklist } from './talk-pipeline-checklist';

const { createFetch, generateSummary, queryResults } = vi.hoisted(() => ({
  createFetch: vi.fn(),
  generateSummary: vi.fn(),
  queryResults: new Map<string, unknown>(),
}));

vi.mock('convex/react', () => ({
  useAction: (action: Parameters<typeof getFunctionName>[0]) =>
    getFunctionName(action) === 'talks:generateTalkSummary'
      ? generateSummary
      : vi.fn(),
  useMutation: (mutation: Parameters<typeof getFunctionName>[0]) =>
    getFunctionName(mutation) === 'talks:createTalkTranscriptFetch'
      ? createFetch
      : vi.fn(),
  useQuery: (query: Parameters<typeof getFunctionName>[0]) =>
    queryResults.get(getFunctionName(query)),
}));

vi.mock('@/features/talks/actions/update-talks-cache', () => ({
  updateTalksCacheAction: vi.fn(),
}));

const talkId = 'talks:the-cross' as TalkId;

function renderChecklist({
  draftSummary,
  fetch = null,
  mediaUrl = 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
  onSave = vi.fn().mockResolvedValue(true),
}: {
  draftSummary?: string;
  fetch?: Record<string, unknown> | null;
  mediaUrl?: string;
  onSave?: () => Promise<boolean>;
}) {
  queryResults.set('talks:getTalk', {
    _id: talkId,
    draftSummary,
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
      onSave={onSave}
      onShowTab={vi.fn()}
      talkId={talkId}
    />
  );
}

describe('TalkPipelineChecklist', () => {
  beforeEach(() => {
    createFetch.mockReset();
    createFetch.mockResolvedValue(null);
    generateSummary.mockReset();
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

  it('saves before Generate again and shows why a run failed', async () => {
    const onSave = vi.fn().mockResolvedValue(true);
    generateSummary.mockResolvedValue({
      message: 'The transcript is too short.',
      status: 'failed',
    });
    const { click } = renderChecklist({
      draftSummary: 'Summary service returned an error.',
      onSave,
    });
    const summary = screen.getByTestId('talk-pipeline-summary');

    await click(
      within(summary).getByRole('button', { name: 'Generate again' })
    );

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(generateSummary).toHaveBeenCalledWith({ talkId });
    expect(await within(summary).findByRole('alert')).toHaveTextContent(
      'The transcript is too short.'
    );
  });

  it('does not generate when saving first fails', async () => {
    const { click } = renderChecklist({
      draftSummary: 'Summary service returned an error.',
      onSave: vi.fn().mockResolvedValue(false),
    });

    await click(screen.getByRole('button', { name: 'Generate again' }));

    expect(generateSummary).not.toHaveBeenCalled();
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

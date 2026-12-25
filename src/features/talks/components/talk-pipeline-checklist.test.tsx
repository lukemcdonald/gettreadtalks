import { describe, expect, it, render, screen, vi, within } from '@/test';

import { getTalkGenerationStatusForViewer } from './talk-generate-status';
import { TalkPipelineChecklist } from './talk-pipeline-checklist';

const onShowTab = vi.fn();

function renderChecklist(
  overrides: Partial<
    Parameters<typeof getTalkGenerationStatusForViewer>[0]
  > = {}
) {
  const stages = getTalkGenerationStatusForViewer({
    fetch: { status: 'success' },
    hasTranscript: true,
    mediaUrl: 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
    study: null,
    ...overrides,
  });

  return render(
    <TalkPipelineChecklist onShowTab={onShowTab} stages={stages} />
  );
}

describe('TalkPipelineChecklist', () => {
  it('shows one row each for transcript, summary, study and details', () => {
    renderChecklist({ detailSuggestions: { status: 'ready' } });

    expect(
      within(screen.getByTestId('talk-pipeline-checklist')).getAllByRole(
        'listitem'
      )
    ).toHaveLength(4);
    expect(screen.getByTestId('talk-pipeline-transcript')).toHaveTextContent(
      'TranscriptReady'
    );
    expect(screen.getByTestId('talk-pipeline-details')).toHaveTextContent(
      'DetailsReady'
    );
  });

  it('reads Failed with no reason in the row', () => {
    renderChecklist({ draftSummary: 'Summary service returned an error.' });
    const summary = screen.getByTestId('talk-pipeline-summary');

    expect(summary).toHaveTextContent('SummaryFailed');
    expect(summary).not.toHaveTextContent('Summary service returned an error.');
    expect(within(summary).getAllByRole('button')).toHaveLength(1);
  });

  it('opens the tab for a row', async () => {
    const { click } = renderChecklist();

    await click(
      within(screen.getByTestId('talk-pipeline-study')).getByRole('button', {
        name: /Study/u,
      })
    );

    expect(onShowTab).toHaveBeenCalledWith('study');
  });

  it('reads Off for a missing service and shows why only on request', async () => {
    const { click } = renderChecklist({
      draftSummary: 'Summary service is not configured.',
    });
    const summary = screen.getByTestId('talk-pipeline-summary');
    const toggle = within(summary).getByRole('button', {
      name: 'Why is Summary off?',
    });

    expect(summary).toHaveAttribute('data-state', 'off');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(summary).not.toHaveTextContent('Summary service is not configured.');

    await click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(summary).toHaveTextContent('Summary service is not configured.');

    await click(toggle);

    expect(summary).not.toHaveTextContent('Summary service is not configured.');
  });

  it('keeps an unsupported media reason behind the transcript row', async () => {
    const { click } = renderChecklist({
      fetch: {
        errorCode: 'UNSUPPORTED_URL',
        message: 'This media URL is not supported.',
        status: 'failed',
      },
      hasTranscript: false,
      mediaUrl: 'https://example.com/talk.mp3',
    });
    const transcript = screen.getByTestId('talk-pipeline-transcript');

    await click(
      within(transcript).getByRole('button', {
        name: 'Why is Transcript unavailable?',
      })
    );

    expect(transcript).toHaveTextContent('This media URL is not supported.');
  });
});

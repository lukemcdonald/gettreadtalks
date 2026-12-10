/// <reference types="vitest/globals" />

import type { SpeakerListItem } from '@/features/speakers/types';
import type { GeneratedTalkResult } from '@/features/talks/components/use-generate-talk-from-media-url';

import { describe, expect, it, render, screen, within } from '@/test';

import { GenerateTalkFillDialog } from './generate-talk-fill-dialog';

const MEDIA_URL = 'https://www.youtube.com/watch?v=abc';

const speakers = [
  { _id: 'speakers:john', firstName: 'John', lastName: 'Smith' },
  { _id: 'speakers:jane', firstName: 'Jane', lastName: 'Doe' },
] as SpeakerListItem[];

function success(fields: { speakerName?: string; title?: string }) {
  return {
    mediaUrl: MEDIA_URL,
    status: 'success',
    text: 'Transcript.',
    ...fields,
  } as GeneratedTalkResult;
}

function renderDialog({
  current = { title: '' },
  result = success({ speakerName: 'Pastor John Smith', title: 'Video Title' }),
  speakerList = speakers,
}: {
  current?: { speakerId?: string; title: string };
  result?: GeneratedTalkResult;
  speakerList?: SpeakerListItem[];
} = {}) {
  const onFill = vi.fn();
  const onOpenChange = vi.fn();
  const view = render(
    <GenerateTalkFillDialog
      current={current}
      onFill={onFill}
      onOpenChange={onOpenChange}
      open
      result={result}
      speakers={speakerList}
    />
  );

  return { ...view, onFill, onOpenChange };
}

function getRowCheckbox(testId: string) {
  return within(screen.getByTestId(testId)).getByRole('checkbox');
}

describe('GenerateTalkFillDialog', () => {
  it('leaves a typed title unticked, ticks an empty speaker, and fills only the speaker', async () => {
    const { click, onFill } = renderDialog({
      current: { title: 'Galatians 5 sermon' },
    });

    expect(getRowCheckbox('fill-title')).not.toBeChecked();
    expect(getRowCheckbox('fill-speaker')).toBeChecked();

    await click(screen.getByRole('button', { name: 'Fill selected' }));

    expect(onFill).toHaveBeenCalledWith({
      speakerId: 'speakers:john',
      title: undefined,
    });
  });

  it('shows an ambiguous or unknown speaker as a hint that cannot be ticked', () => {
    renderDialog({
      result: success({ speakerName: 'John Smith', title: 'Video Title' }),
      speakerList: [
        ...speakers,
        { _id: 'speakers:john-2', firstName: 'John', lastName: 'Smith' },
      ] as SpeakerListItem[],
    });

    expect(screen.getByTestId('fill-speaker')).toHaveTextContent(
      'Found: John Smith'
    );
    expect(getRowCheckbox('fill-speaker')).not.toBeChecked();
    expect(getRowCheckbox('fill-speaker')).toHaveAttribute(
      'aria-disabled',
      'true'
    );
  });

  it('disables Fill selected when nothing is ticked', async () => {
    const { click } = renderDialog();

    await click(getRowCheckbox('fill-title'));
    await click(getRowCheckbox('fill-speaker'));

    expect(
      screen.getByRole('button', { name: 'Fill selected' })
    ).toBeDisabled();
  });

  it('offers only Close when nothing found can fill a field', () => {
    renderDialog({ result: success({ speakerName: 'Jane Unknown' }) });

    expect(screen.getByTestId('fill-speaker')).toHaveTextContent(
      'Found: Jane Unknown'
    );
    expect(screen.queryByTestId('fill-title')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Fill selected' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });

  it('notes a transcript still being made', () => {
    renderDialog({
      result: {
        jobId: 'job-1',
        mediaUrl: MEDIA_URL,
        serviceUrl: MEDIA_URL,
        status: 'processing',
      },
    });

    expect(screen.getByTestId('fill-processing-note')).toBeInTheDocument();
    expect(
      screen.getByText('Nothing to fill until the transcript is ready.')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });
});

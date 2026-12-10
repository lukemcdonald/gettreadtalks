/// <reference types="vitest/globals" />

import type { SpeakerListItem } from '@/features/speakers/types';

import { describe, expect, it, render, screen, waitFor } from '@/test';

import { CreateTalkForm } from './create-talk-form';

const { createTalkAction, generate } = vi.hoisted(() => ({
  createTalkAction: vi.fn(),
  generate: vi.fn(),
}));

vi.mock('convex/react', () => ({
  useAction: () => generate,
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/manage/talks/new',
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/features/talks/actions/create-talk', () => ({ createTalkAction }));

vi.mock('@/features/speakers/actions/create-speaker', () => ({
  createSpeakerAction: vi.fn(),
}));

vi.mock('@/services/errors', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/errors')>()),
  reportUnexpectedError: () => 'Something went wrong.',
}));

const URL_A = 'https://www.youtube.com/watch?v=aaa';
const URL_B = 'https://www.youtube.com/watch?v=bbb';

const speakers = [
  { _id: 'speakers:john', firstName: 'John', lastName: 'Smith' },
] as SpeakerListItem[];

const successResult = {
  mediaUrl: URL_A,
  sourceTitle: 'Video Title',
  speakerName: 'John Smith',
  status: 'success',
  text: 'Transcript.',
  title: 'Video Title',
} as const;

const processingResult = {
  jobId: 'job-1',
  mediaUrl: URL_A,
  serviceUrl: 'https://example.com/talk.mp3',
  status: 'processing',
} as const;

function renderForm() {
  const view = render(<CreateTalkForm speakers={speakers} />);
  const mediaUrl = screen.getByLabelText(/Media URL/u);
  const generateButton = screen.getByTestId('generate-talk');

  return {
    ...view,
    generateButton,
    mediaUrl,
    async setMediaUrl(value: string) {
      await view.clear(mediaUrl);
      await view.type(mediaUrl, value);
    },
  };
}

function lastCreateInput() {
  return createTalkAction.mock.calls.at(-1)?.[0];
}

beforeEach(() => {
  generate.mockReset();
  createTalkAction.mockReset();
  createTalkAction.mockResolvedValue({
    data: { talkId: 'talks:new' },
    success: true,
  });
});

describe('CreateTalkForm Generate', () => {
  it('enables Generate only for an http(s) media URL', async () => {
    const { generateButton, setMediaUrl } = renderForm();

    expect(generateButton).toBeDisabled();
    await setMediaUrl('ftp://example.com/talk');
    expect(generateButton).toBeDisabled();
    await setMediaUrl(URL_A);
    expect(generateButton).toBeEnabled();
  });

  it('locks the form while Generate runs', async () => {
    generate.mockReturnValue(Promise.withResolvers().promise);
    const { click, generateButton, mediaUrl, setMediaUrl } = renderForm();

    await setMediaUrl(URL_A);
    await click(generateButton);

    expect(mediaUrl).toBeDisabled();
    expect(screen.getByLabelText(/Title/u)).toBeDisabled();
    expect(screen.getByRole('combobox', { name: /Speaker/u })).toBeDisabled();
    expect(generateButton).toBeDisabled();
    expect(screen.getByTestId('editor-save')).toBeDisabled();
  });

  it('fills the chosen fields and sends the result on Create', async () => {
    generate.mockResolvedValue(successResult);
    const { click, generateButton, setMediaUrl } = renderForm();

    await setMediaUrl(URL_A);
    await click(generateButton);
    await click(await screen.findByRole('button', { name: 'Fill selected' }));

    expect(screen.getByLabelText(/Title/u)).toHaveValue('Video Title');

    await click(screen.getByTestId('editor-save'));

    await waitFor(() => {
      expect(lastCreateInput()).toMatchObject({
        prefetchedTranscript: {
          mediaUrl: URL_A,
          sourceTitle: 'Video Title',
          text: 'Transcript.',
        },
        speakerId: 'speakers:john',
        title: 'Video Title',
      });
    });
  });

  it('writes nothing on Cancel and reopens from the held result without fetching again', async () => {
    generate.mockResolvedValue(successResult);
    const { click, generateButton, setMediaUrl } = renderForm();

    await setMediaUrl(URL_A);
    await click(generateButton);
    await click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(screen.getByLabelText(/Title/u)).toHaveValue('');
    expect(screen.getByLabelText(/Title/u)).toBeEnabled();

    await click(generateButton);

    expect(
      await screen.findByRole('button', { name: 'Fill selected' })
    ).toBeInTheDocument();
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it('drops the result when the media URL changes', async () => {
    generate.mockResolvedValue(successResult);
    const { click, generateButton, setMediaUrl } = renderForm();

    await setMediaUrl(URL_A);
    await click(generateButton);
    await click(await screen.findByRole('button', { name: 'Fill selected' }));
    await setMediaUrl(URL_B);
    await click(screen.getByTestId('editor-save'));

    await waitFor(() => {
      expect(lastCreateInput()).toMatchObject({ mediaUrl: URL_B });
    });
    expect(lastCreateInput()?.prefetchedTranscript).toBeUndefined();
  });

  it('leaves the form unchanged on Not now', async () => {
    generate.mockResolvedValue({ status: 'needsConfirmation' });
    const { click, generateButton, mediaUrl, setMediaUrl } = renderForm();

    await setMediaUrl(URL_A);
    await click(generateButton);
    await click(await screen.findByRole('button', { name: 'Not now' }));

    expect(generate).toHaveBeenCalledTimes(1);
    expect(mediaUrl).toBeEnabled();
    expect(screen.getByLabelText(/Title/u)).toHaveValue('');
    expect(generateButton).toBeEnabled();
  });

  it('keeps a still-processing job for its URL and sends it on Create', async () => {
    generate
      .mockResolvedValueOnce({ status: 'needsConfirmation' })
      .mockResolvedValueOnce(processingResult);
    const { click, generateButton, setMediaUrl, type } = renderForm();

    await setMediaUrl(URL_A);
    await click(generateButton);
    await click(await screen.findByRole('button', { name: /^Generate/u }));

    expect(generate).toHaveBeenLastCalledWith({
      confirmCost: true,
      mediaUrl: URL_A,
    });
    expect(
      await screen.findByTestId('fill-processing-note')
    ).toBeInTheDocument();

    await click(screen.getByRole('button', { name: 'Close' }));

    expect(screen.getByTestId('generate-talk-status')).toHaveTextContent(
      'still being made'
    );
    expect(generateButton).toBeDisabled();

    await setMediaUrl(URL_B);
    expect(generateButton).toBeEnabled();
    await setMediaUrl(URL_A);
    expect(generateButton).toBeDisabled();

    await type(screen.getByLabelText(/Title/u), 'Typed Title');
    await click(screen.getByRole('combobox', { name: /Speaker/u }));
    await click(await screen.findByRole('option', { name: /John Smith/u }));
    await click(screen.getByTestId('editor-save'));

    await waitFor(() => {
      expect(lastCreateInput()).toMatchObject({
        prefetchedTranscript: {
          jobId: 'job-1',
          mediaUrl: URL_A,
          serviceUrl: processingResult.serviceUrl,
        },
        speakerId: 'speakers:john',
      });
    });
  });

  it('shows a plain message when Generate fails and keeps fields editable', async () => {
    generate.mockRejectedValue(new Error('Raw upstream failure'));
    const { click, generateButton, setMediaUrl } = renderForm();

    await setMediaUrl(URL_A);
    await click(generateButton);

    expect(
      await screen.findByText('Something went wrong.')
    ).toBeInTheDocument();
    expect(screen.queryByText(/Raw upstream failure/u)).toBeNull();
    expect(screen.getByLabelText(/Title/u)).toBeEnabled();
  });

  it('clears a failure message when the media URL changes', async () => {
    generate.mockResolvedValue({
      message: 'The video was not found.',
      status: 'failed',
    });
    const { click, generateButton, setMediaUrl } = renderForm();

    await setMediaUrl(URL_A);
    await click(generateButton);
    expect(
      await screen.findByText('The video was not found.')
    ).toBeInTheDocument();

    await setMediaUrl(URL_B);
    expect(screen.queryByText('The video was not found.')).toBeNull();
  });
});

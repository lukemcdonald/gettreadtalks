/// <reference types="vitest/globals" />

import { describe, expect, it, render, screen, waitFor } from '@/test';

import { CreateTalkForm } from './create-talk-form';

const { createTalkAction } = vi.hoisted(() => ({
  createTalkAction: vi.fn(),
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

const MEDIA_URL = 'https://www.youtube.com/watch?v=aaa';

function renderForm() {
  return render(<CreateTalkForm collections={[]} speakers={[]} topics={[]} />);
}

beforeEach(() => {
  createTalkAction.mockReset();
  createTalkAction.mockResolvedValue({
    data: { talkId: 'talks:new' },
    success: true,
  });
});

describe('CreateTalkForm', () => {
  it('creates a talk from a media URL alone', async () => {
    const { click, type } = renderForm();

    expect(screen.getByTestId('editor-save')).toHaveTextContent('Create Talk');

    await type(screen.getByLabelText(/Media URL/u), MEDIA_URL);

    expect(screen.getByTestId('editor-save')).toHaveTextContent(
      'Create and Generate'
    );

    await click(screen.getByTestId('editor-save'));

    await waitFor(() => {
      expect(createTalkAction).toHaveBeenCalledTimes(1);
    });
    expect(createTalkAction.mock.calls[0]?.[0]).toMatchObject({
      mediaUrl: MEDIA_URL,
      speakerId: undefined,
      title: '',
    });
  });

  it('requires only the media URL', async () => {
    const { click } = renderForm();

    await click(screen.getByTestId('editor-save'));

    expect(screen.getByLabelText(/Media URL/u)).toBeRequired();
    expect(screen.getByLabelText(/^Title/u)).not.toBeRequired();
    expect(createTalkAction).not.toHaveBeenCalled();
  });

  it('shows the same fields as the editor', () => {
    renderForm();

    for (const label of [/^Title/u, /^Slug/u, /^Scripture/u, /^Format/u]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
  });
});

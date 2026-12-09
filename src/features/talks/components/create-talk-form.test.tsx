/// <reference types="vitest/globals" />

import type { YouTubeDetailsResult } from '@/features/talks/actions/fetch-youtube-details';

import { act, describe, expect, it, render, screen, waitFor } from '@/test';

import { CreateTalkForm } from './create-talk-form';

const { createTalkAction, fetchYouTubeDetailsAction } = vi.hoisted(() => ({
  createTalkAction: vi.fn(),
  fetchYouTubeDetailsAction:
    vi.fn<(url: unknown) => Promise<YouTubeDetailsResult>>(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('@/features/speakers/actions/create-speaker', () => ({
  createSpeakerAction: vi.fn(),
}));
vi.mock('@/features/talks/actions/create-talk', () => ({ createTalkAction }));
vi.mock('@/features/talks/actions/fetch-youtube-details', () => ({
  fetchYouTubeDetailsAction,
}));

const YOUTUBE_URL = 'https://www.youtube.com/watch?v=abc123DEF45';

function found(title: string) {
  return Promise.resolve({ status: 'found', title } as const);
}

function renderForm() {
  const view = render(<CreateTalkForm speakers={[]} />);

  return {
    ...view,
    mediaUrl: () => screen.getByLabelText(/Media URL/u),
    title: () => screen.getByLabelText(/Title/u),
  };
}

async function enterUrl(view: ReturnType<typeof renderForm>, url: string) {
  await view.clear(view.mediaUrl());
  await view.type(view.mediaUrl(), url);
  await view.tab();
}

describe('CreateTalkForm title lookup', () => {
  beforeEach(() => {
    fetchYouTubeDetailsAction.mockReset();
  });

  it('fills an empty title once per URL', async () => {
    fetchYouTubeDetailsAction.mockReturnValue(found('Grace Alone'));
    const view = renderForm();

    await enterUrl(view, YOUTUBE_URL);

    await waitFor(() => {
      expect(view.title()).toHaveValue('Grace Alone');
    });

    await view.click(view.mediaUrl());
    await view.tab();

    expect(fetchYouTubeDetailsAction).toHaveBeenCalledTimes(1);
    expect(fetchYouTubeDetailsAction).toHaveBeenCalledWith(YOUTUBE_URL);
  });

  it('offers the title as a suggestion when Title has text', async () => {
    fetchYouTubeDetailsAction.mockReturnValue(found('Grace Alone'));
    const view = renderForm();

    await view.type(view.title(), 'My title');
    await enterUrl(view, YOUTUBE_URL);
    await view.click(
      await screen.findByRole('button', { name: 'Use suggested title' })
    );

    expect(view.title()).toHaveValue('Grace Alone');
  });

  it('hides a dismissed suggestion and keeps the typed title', async () => {
    fetchYouTubeDetailsAction.mockReturnValue(found('Grace Alone'));
    const view = renderForm();

    await view.type(view.title(), 'My title');
    await enterUrl(view, YOUTUBE_URL);
    await view.click(
      await screen.findByRole('button', { name: 'Dismiss suggested title' })
    );

    expect(
      screen.queryByRole('button', { name: 'Use suggested title' })
    ).toBeNull();
    expect(view.title()).toHaveValue('My title');
  });

  it('drops a response for a URL that is no longer in the field', async () => {
    const first = Promise.withResolvers<YouTubeDetailsResult>();

    fetchYouTubeDetailsAction.mockReturnValueOnce(first.promise);
    const view = renderForm();

    await enterUrl(view, YOUTUBE_URL);
    await enterUrl(view, 'https://example.com/talk.mp3');
    await act(async () => {
      first.resolve({ status: 'found', title: 'Stale title' });
      await first.promise;
    });

    expect(view.title()).toHaveValue('');
  });

  it('suggests rather than fills a title that was typed and cleared', async () => {
    fetchYouTubeDetailsAction.mockReturnValue(found('Grace Alone'));
    const view = renderForm();

    await view.type(view.title(), 'x');
    await view.clear(view.title());
    await enterUrl(view, YOUTUBE_URL);

    expect(
      await screen.findByRole('button', { name: 'Use suggested title' })
    ).toBeInTheDocument();
    expect(view.title()).toHaveValue('');
  });

  it('does not start a second lookup while one is running', async () => {
    const pending = Promise.withResolvers<YouTubeDetailsResult>();

    fetchYouTubeDetailsAction.mockReturnValueOnce(pending.promise);
    const view = renderForm();

    await view.type(view.mediaUrl(), YOUTUBE_URL);
    await view.click(screen.getByRole('button', { name: 'Refresh details' }));
    await act(async () => {
      pending.resolve({ status: 'found', title: 'Grace Alone' });
      await pending.promise;
    });

    expect(fetchYouTubeDetailsAction).toHaveBeenCalledTimes(1);
    expect(view.title()).toHaveValue('Grace Alone');
  });

  it('never looks up a non-YouTube URL', async () => {
    const view = renderForm();

    await enterUrl(view, 'https://vimeo.com/123456');

    expect(fetchYouTubeDetailsAction).not.toHaveBeenCalled();
  });

  it('shows the plain message for an unavailable video and keeps the title editable', async () => {
    fetchYouTubeDetailsAction.mockResolvedValue({
      message: 'This video is private or unavailable. Enter the title by hand.',
      status: 'failed',
    });
    const view = renderForm();

    await enterUrl(view, YOUTUBE_URL);

    await waitFor(() => {
      expect(screen.getByTestId('youtube-lookup-status')).toHaveTextContent(
        'This video is private or unavailable. Enter the title by hand.'
      );
    });

    await view.type(view.title(), 'Typed title');

    expect(view.title()).toHaveValue('Typed title');
  });

  it('looks up the same URL again on Refresh details', async () => {
    fetchYouTubeDetailsAction.mockReturnValue(found('Grace Alone'));
    const view = renderForm();

    await enterUrl(view, YOUTUBE_URL);
    await waitFor(() => {
      expect(view.title()).toHaveValue('Grace Alone');
    });
    await view.click(screen.getByRole('button', { name: 'Refresh details' }));

    expect(fetchYouTubeDetailsAction).toHaveBeenCalledTimes(2);
  });

  it('notes when the title already matches YouTube', async () => {
    fetchYouTubeDetailsAction.mockReturnValue(found('Grace Alone'));
    const view = renderForm();

    await view.type(view.title(), 'Grace Alone');
    await enterUrl(view, YOUTUBE_URL);

    await waitFor(() => {
      expect(screen.getByTestId('youtube-lookup-status')).toHaveTextContent(
        'Title already matches YouTube.'
      );
    });
    expect(
      screen.queryByRole('button', { name: 'Use suggested title' })
    ).toBeNull();
  });
});

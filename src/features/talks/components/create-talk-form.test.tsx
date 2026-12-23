/// <reference types="vitest/globals" />

import type { TalkId } from '@/features/talks/types';

import { describe, expect, it, render, screen } from '@/test';

import { CreateTalkForm } from './create-talk-form';

const MEDIA_URL = 'https://www.youtube.com/watch?v=aaa';

function renderForm() {
  const calls: unknown[][] = [];

  function createTalkAction(...args: unknown[]) {
    calls.push(args);
    return Promise.resolve({
      data: { talkId: 'talks:new' as TalkId },
      success: true as const,
    });
  }

  return {
    ...render(
      <CreateTalkForm
        collections={[]}
        createTalkAction={createTalkAction}
        speakers={[]}
        topics={[]}
      />,
      { pathname: '/manage/talks/new' }
    ),
    calls,
  };
}

describe('CreateTalkForm', () => {
  it('creates a talk from a media URL alone and opens its editor', async () => {
    const { calls, click, router, type } = renderForm();

    expect(screen.getByTestId('editor-save')).toHaveTextContent('Create Talk');

    await type(screen.getByLabelText(/Media URL/u), MEDIA_URL);

    expect(screen.getByTestId('editor-save')).toHaveTextContent(
      'Create and Generate'
    );

    await click(screen.getByTestId('editor-save'));

    expect(await screen.findByText('Talk created')).toBeVisible();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.[0]).toMatchObject({
      mediaUrl: MEDIA_URL,
      speakerId: undefined,
      title: '',
    });
    expect(router.replace).toHaveBeenCalledWith('/manage/talks/talks:new');
  });

  it('requires only the media URL', async () => {
    const { calls, click } = renderForm();

    await click(screen.getByTestId('editor-save'));

    expect(screen.getByLabelText(/Media URL/u)).toBeRequired();
    expect(screen.getByLabelText(/^Title/u)).not.toBeRequired();
    expect(calls).toEqual([]);
  });

  it('shows schema errors on their fields and does not create', async () => {
    const { calls, click, type } = renderForm();

    await type(screen.getByLabelText(/Media URL/u), 'not a url');
    await type(screen.getByLabelText(/^Title/u), 'A');
    await click(screen.getByTestId('editor-save'));

    expect(await screen.findByText('Please enter a valid URL')).toBeVisible();
    expect(
      screen.getByText('Title must be at least 2 characters')
    ).toBeVisible();
    expect(calls).toEqual([]);
  });

  it('shows the same fields as the editor', () => {
    renderForm();

    for (const label of [/^Title/u, /^Slug/u, /^Scripture/u, /^Format/u]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
  });
});

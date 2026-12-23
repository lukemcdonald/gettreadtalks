/// <reference types="vitest/globals" />

import type { ClipId } from '@/features/clips/types';
import type { ActionResult } from '@/lib/forms/types';

import { describe, expect, it, render, screen } from '@/test';

import { CreateClipForm } from './create-clip-form';

const MEDIA_URL = 'https://www.youtube.com/watch?v=aaa';

function renderForm(result: ActionResult<{ clipId: ClipId }>) {
  const calls: unknown[][] = [];

  function createClipAction(...args: unknown[]) {
    calls.push(args);
    return Promise.resolve(result);
  }

  return {
    ...render(
      <CreateClipForm
        createClipAction={createClipAction}
        speakers={[]}
        talks={[]}
      />,
      { pathname: '/manage/clips/new' }
    ),
    calls,
  };
}

describe('CreateClipForm', () => {
  it('creates a clip from a media URL alone and opens its editor', async () => {
    const { calls, click, router, type } = renderForm({
      data: { clipId: 'clips:new' as ClipId },
      success: true,
    });

    await type(screen.getByLabelText(/Media URL/u), MEDIA_URL);
    await click(screen.getByTestId('editor-save'));

    expect(await screen.findByText('Clip created')).toBeVisible();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.[0]).toMatchObject({ mediaUrl: MEDIA_URL, title: '' });
    expect(router.replace).toHaveBeenCalledWith('/manage/clips/clips:new');
  });

  it('shows the server error and stays on the form when creating fails', async () => {
    const { click, router, type } = renderForm({
      errors: { _form: 'Could not create the clip.' },
      success: false,
    });

    await type(screen.getByLabelText(/Media URL/u), MEDIA_URL);
    await click(screen.getByTestId('editor-save'));

    expect(await screen.findByText('Could not create the clip.')).toBeVisible();
    expect(screen.queryByText('Clip created')).not.toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });
});

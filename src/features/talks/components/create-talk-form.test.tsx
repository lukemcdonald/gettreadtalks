/// <reference types="vitest/globals" />

import type { FetchRepeatTalk } from './repeat-talk-warning';
import type { TalkId } from '@/features/talks/types';

import { act, describe, expect, it, render, screen, waitFor } from '@/test';

import { CreateTalkForm } from './create-talk-form';

const MEDIA_URL = 'https://www.youtube.com/watch?v=aaa';

const CREATED = {
  data: { talkId: 'talks:new' as TalkId },
  success: true,
} as const;

function renderForm({
  created = Promise.resolve(CREATED),
  fetchRepeatTalk = () => Promise.resolve(null),
}: {
  created?: Promise<typeof CREATED>;
  fetchRepeatTalk?: FetchRepeatTalk;
} = {}) {
  const calls: unknown[][] = [];

  async function createTalkAction(...args: unknown[]) {
    calls.push(args);
    return await created;
  }

  return {
    ...render(
      <CreateTalkForm
        collections={[]}
        createTalkAction={createTalkAction}
        fetchRepeatTalk={fetchRepeatTalk}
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

  it('saves during a check and does not report the new talk as a repeat', async () => {
    const check = Promise.withResolvers<Awaited<ReturnType<FetchRepeatTalk>>>();
    const created = Promise.withResolvers<typeof CREATED>();
    let checks = 0;
    const { calls, click, type } = renderForm({
      created: created.promise,
      fetchRepeatTalk: async () => {
        checks += 1;
        return await check.promise;
      },
    });

    await type(screen.getByLabelText(/Media URL/u), MEDIA_URL);
    await waitFor(() => {
      expect(checks).toBe(1);
    });
    await click(screen.getByTestId('editor-save'));
    expect(calls).toHaveLength(1);

    await act(async () => {
      check.resolve({
        _id: 'talks:new' as TalkId,
        slug: '',
        status: 'draft',
        title: '',
      });
      await check.promise;
    });
    expect(screen.queryByTestId('repeat-talk-warning')).toBeNull();

    await act(async () => {
      created.resolve(CREATED);
      await created.promise;
    });
    expect(await screen.findByText('Talk created')).toBeVisible();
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

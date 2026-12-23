/// <reference types="vitest/globals" />

import type { ClipId } from '@/features/clips/types';
import type { StatusType } from '@/lib/entities/types';
import type { ActionResult } from '@/lib/forms/types';

import { describe, expect, it, render, screen } from '@/test';

import { EditClipForm } from './edit-clip-form';

const clip = {
  _id: 'clips:grace' as ClipId,
  mediaUrl: 'https://example.com/clip.mp4',
  slug: 'grace',
  title: 'Grace',
};

const SAVED = { data: { clipId: clip._id }, success: true } as const;
const DONE = { data: null, success: true } as const;

function renderForm(
  status: StatusType,
  {
    publish = DONE,
    update = SAVED,
  }: {
    publish?: ActionResult<null>;
    update?: ActionResult<{ clipId: ClipId }>;
  } = {}
) {
  const calls: unknown[][] = [];

  function record<TResult>(name: string, result: TResult) {
    return (...args: unknown[]) => {
      calls.push([name, ...args]);
      return Promise.resolve(result);
    };
  }

  return {
    ...render(
      <EditClipForm
        clip={{ ...clip, status }}
        destroyClipAction={record('destroy', DONE)}
        publishClipAction={record('publish', publish)}
        speakers={[]}
        talks={[]}
        unpublishClipAction={record('unpublish', DONE)}
        updateClipAction={record('update', update)}
      />
    ),
    calls,
  };
}

describe('EditClipForm', () => {
  it('publishes a draft clip from the main button', async () => {
    const { calls, click } = renderForm('draft');

    await click(screen.getByRole('button', { name: 'Publish' }));

    expect(await screen.findByText('Published')).toBeVisible();
    expect(calls).toEqual([['publish', clip._id]]);
  });

  it('saves edits as a draft before publishing them', async () => {
    const { calls, click, type } = renderForm('draft');

    await type(screen.getByLabelText(/Title/u), ' Abounding');
    await click(screen.getByRole('button', { name: 'Publish' }));

    expect(await screen.findByText('Published')).toBeVisible();
    expect(calls).toEqual([
      [
        'update',
        expect.not.objectContaining({ status: expect.anything() }),
        clip._id,
      ],
      ['publish', clip._id],
    ]);
    expect(calls[0]?.[1]).toMatchObject({
      mediaUrl: clip.mediaUrl,
      title: 'Grace Abounding',
    });
  });

  it('saves edits when Enter is pressed in a field', async () => {
    const { calls, type } = renderForm('draft');

    await type(screen.getByLabelText(/Title/u), ' Abounding{Enter}');

    expect(await screen.findByText('Saved')).toBeVisible();
    expect(calls).toEqual([
      [
        'update',
        expect.objectContaining({ title: 'Grace Abounding' }),
        clip._id,
      ],
    ]);
  });

  it('shows the server error and does not publish when the save fails', async () => {
    const { calls, click, type } = renderForm('draft', {
      update: { errors: { _form: 'Could not save the clip.' }, success: false },
    });

    await type(screen.getByLabelText(/Title/u), ' Abounding');
    await click(screen.getByRole('button', { name: 'Publish' }));

    expect(await screen.findByText('Could not save the clip.')).toBeVisible();
    expect(calls.map(([name]) => name)).toEqual(['update']);
    expect(screen.getByTestId('editor-save')).toHaveAttribute(
      'data-save-state',
      'dirty'
    );
  });

  it('shows an error toast when publishing fails', async () => {
    const { click } = renderForm('draft', {
      publish: { errors: { _form: 'Nope' }, success: false },
    });

    await click(screen.getByRole('button', { name: 'Publish' }));

    expect(await screen.findByText('Failed to publish clip')).toBeVisible();
    expect(screen.queryByText('Published')).not.toBeInTheDocument();
  });

  it('saves a published clip and offers Unpublish in the menu', async () => {
    const { calls, click } = renderForm('published');

    await click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Saved')).toBeVisible();
    expect(calls.map(([name]) => name)).toEqual(['update']);

    await click(screen.getByRole('button', { name: 'More actions' }));
    await click(screen.getByRole('menuitem', { name: 'Unpublish' }));

    expect(calls.at(-1)).toEqual(['unpublish', clip._id]);
  });

  it('links a published clip to its public page', async () => {
    const { click } = renderForm('published');

    expect(screen.getByTestId('public-path-link')).toHaveAttribute(
      'href',
      '/clips/grace'
    );

    await click(screen.getByRole('button', { name: 'More actions' }));

    expect(screen.getByRole('menuitem', { name: 'View' })).toBeVisible();
  });

  it('has no public link on a draft clip', () => {
    renderForm('draft');

    expect(screen.queryByTestId('public-path-link')).toBeNull();
  });

  it('has no Status field', () => {
    renderForm('draft');

    expect(
      screen.queryByRole('combobox', { name: 'Status' })
    ).not.toBeInTheDocument();
  });
});

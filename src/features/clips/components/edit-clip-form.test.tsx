/// <reference types="vitest/globals" />

import type { ClipId } from '@/features/clips/types';
import type { StatusType } from '@/lib/entities/types';

import {
  beforeEach,
  describe,
  expect,
  it,
  render,
  screen,
  waitFor,
} from '@/test';

import { EditClipForm } from './edit-clip-form';

const { publishClipAction, unpublishClipAction, updateClipAction } = vi.hoisted(
  () => ({
    publishClipAction: vi.fn(),
    unpublishClipAction: vi.fn(),
    updateClipAction: vi.fn(),
  })
);

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@/features/clips/actions/update-clip', () => ({
  updateClipAction,
}));

vi.mock('@/features/clips/actions/destroy-clip', () => ({
  destroyClipAction: vi.fn(),
}));

vi.mock('@/features/clips/actions/publish-clip', () => ({
  publishClipAction,
}));

vi.mock('@/features/clips/actions/unpublish-clip', () => ({
  unpublishClipAction,
}));

const clip = {
  _id: 'clips:grace' as ClipId,
  mediaUrl: 'https://example.com/clip.mp4',
  slug: 'grace',
  title: 'Grace',
};

function renderForm(status: StatusType) {
  return render(
    <EditClipForm clip={{ ...clip, status }} speakers={[]} talks={[]} />
  );
}

beforeEach(() => {
  for (const action of [
    publishClipAction,
    unpublishClipAction,
    updateClipAction,
  ]) {
    action.mockReset();
    action.mockResolvedValue({ data: null, success: true });
  }
});

describe('EditClipForm', () => {
  it('publishes a draft clip from the main button', async () => {
    const { click } = renderForm('draft');

    await click(screen.getByRole('button', { name: 'Publish' }));

    expect(publishClipAction).toHaveBeenCalledWith(clip._id);
  });

  it('saves edits as a draft before publishing them', async () => {
    const { click, type } = renderForm('draft');

    await type(screen.getByLabelText(/Title/u), ' Abounding');
    await click(screen.getByRole('button', { name: 'Publish' }));

    expect(updateClipAction).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Grace Abounding' }),
      clip._id
    );
    expect(updateClipAction).not.toHaveBeenCalledWith(
      expect.objectContaining({ status: expect.anything() }),
      clip._id
    );
    expect(publishClipAction).toHaveBeenCalledWith(clip._id);
    expect(updateClipAction.mock.invocationCallOrder[0]).toBeLessThan(
      publishClipAction.mock.invocationCallOrder[0] ?? 0
    );
  });

  it('saves edits when Enter is pressed in a field', async () => {
    const { type } = renderForm('draft');

    await type(screen.getByLabelText(/Title/u), ' Abounding{Enter}');

    await waitFor(() => {
      expect(updateClipAction).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Grace Abounding' }),
        clip._id
      );
    });
    expect(publishClipAction).not.toHaveBeenCalled();
  });

  it('saves a published clip and offers Unpublish in the menu', async () => {
    const { click } = renderForm('published');

    await click(screen.getByRole('button', { name: 'Save' }));

    expect(updateClipAction).toHaveBeenCalledTimes(1);
    expect(publishClipAction).not.toHaveBeenCalled();

    await click(screen.getByRole('button', { name: 'More actions' }));
    await click(screen.getByRole('menuitem', { name: 'Unpublish' }));

    expect(unpublishClipAction).toHaveBeenCalledWith(clip._id);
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

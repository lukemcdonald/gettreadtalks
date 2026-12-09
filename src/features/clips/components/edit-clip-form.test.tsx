/// <reference types="vitest/globals" />

import type { ClipId } from '@/features/clips/types';
import type { StatusType } from '@/lib/entities/types';

import { beforeEach, describe, expect, it, render, screen } from '@/test';

import { EditClipForm } from './edit-clip-form';

const { updateClipAction } = vi.hoisted(() => ({
  updateClipAction: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@/features/clips/actions/update-clip', () => ({
  updateClipAction,
}));

const clip = {
  _id: 'clips:grace' as ClipId,
  mediaUrl: 'https://example.com/clip.mp4',
  title: 'Grace',
};

function renderForm({
  status,
  statusPrefill,
}: {
  status: StatusType;
  statusPrefill?: 'archived';
}) {
  return render(
    <EditClipForm
      clip={{ ...clip, status }}
      speakers={[]}
      statusPrefill={statusPrefill}
      talks={[]}
    />
  );
}

beforeEach(() => {
  updateClipAction.mockReset();
  updateClipAction.mockResolvedValue({
    data: { clipId: clip._id },
    success: true,
  });
});

describe('EditClipForm publish', () => {
  it('publishes a backlog clip by saving it with the published status', async () => {
    const { click } = renderForm({ status: 'backlog' });

    await click(screen.getByTestId('editor-publish'));

    expect(updateClipAction).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'published', title: 'Grace' }),
      clip._id
    );
  });

  it('hides Publish once the clip is published and keeps it in Status', () => {
    renderForm({ status: 'published' });

    expect(screen.queryByTestId('editor-publish')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent(
      'Published'
    );
  });
});

describe('EditClipForm status pre-fill', () => {
  it('shows an unsaved archived status and saves it', async () => {
    const { click } = renderForm({
      status: 'published',
      statusPrefill: 'archived',
    });

    expect(screen.getByTestId('unsaved-status-notice')).toHaveTextContent(
      'Status was pre-filled as Archived and is not saved until you press Save.'
    );
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent(
      'Archived'
    );

    await click(screen.getByTestId('editor-save'));

    expect(updateClipAction).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'archived' }),
      clip._id
    );
  });

  it('hides the notice when the clip is already archived', () => {
    renderForm({ status: 'archived', statusPrefill: 'archived' });

    expect(
      screen.queryByTestId('unsaved-status-notice')
    ).not.toBeInTheDocument();
  });
});

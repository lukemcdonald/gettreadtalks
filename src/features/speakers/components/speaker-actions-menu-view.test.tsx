/// <reference types="vitest/globals" />

import type { Speaker } from '@/features/speakers/types';

import { buildSpeakerPath } from '@/features/speakers/utils';
import { describe, expect, it, render, screen } from '@/test';

import { SpeakerActionsMenuView } from './speaker-actions-menu-view';

describe('SpeakerActionsMenuView', () => {
  const speaker = {
    _id: 'speakers:john-piper' as Speaker['_id'],
    firstName: 'John',
    lastName: 'Piper',
    slug: 'john-piper',
  };

  it('shows View and Delete without Edit when published', async () => {
    const viewUrl = buildSpeakerPath(speaker);
    const { click } = render(
      <SpeakerActionsMenuView
        clipCount={0}
        onDeleteAction={vi.fn()}
        speaker={speaker}
        talkCount={1}
        viewUrl={viewUrl}
      />
    );

    await click(screen.getByRole('button', { name: 'More actions' }));

    expect(screen.getByRole('menuitem', { name: 'View' })).toHaveAttribute(
      'href',
      viewUrl
    );
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
    expect(
      screen.queryByRole('menuitem', { name: 'Edit' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: 'Archive' })
    ).not.toBeInTheDocument();
  });

  it('hides View when the speaker has no public page', async () => {
    const { click } = render(
      <SpeakerActionsMenuView
        clipCount={0}
        onDeleteAction={vi.fn()}
        speaker={speaker}
        talkCount={0}
      />
    );

    await click(screen.getByRole('button', { name: 'More actions' }));

    expect(
      screen.queryByRole('menuitem', { name: 'View' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
  });

  it('deletes after confirming, then shows a toast and refreshes', async () => {
    const onDeleteAction = vi.fn();
    const { click, router } = render(
      <SpeakerActionsMenuView
        clipCount={0}
        onDeleteAction={onDeleteAction}
        speaker={speaker}
        talkCount={0}
      />
    );

    await click(screen.getByRole('button', { name: 'More actions' }));
    await click(screen.getByRole('menuitem', { name: 'Delete' }));
    await click(screen.getByRole('button', { name: 'Delete' }));

    expect(onDeleteAction).toHaveBeenCalledWith(speaker._id);
    expect(await screen.findByText('Speaker deleted')).toBeInTheDocument();
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it('blocks deleting a speaker that still has talks or clips', async () => {
    const onDeleteAction = vi.fn();
    const { click } = render(
      <SpeakerActionsMenuView
        clipCount={2}
        onDeleteAction={onDeleteAction}
        speaker={speaker}
        talkCount={1}
      />
    );

    await click(screen.getByRole('button', { name: 'More actions' }));
    await click(screen.getByRole('menuitem', { name: 'Delete' }));

    expect(screen.getByText(/1 talk and 2 clips associated/u)).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Delete' })
    ).not.toBeInTheDocument();
    expect(onDeleteAction).not.toHaveBeenCalled();
  });
});

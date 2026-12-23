/// <reference types="vitest/globals" />

import type { TalkWithSpeakerAndTopics } from '@/features/talks/types';
import type { ComponentProps } from 'react';

import { buildTalkEditPath, buildTalkPath } from '@/features/talks/utils';
import { buildAdminListPath } from '@/lib/entities/paths';
import { describe, expect, it, render, screen } from '@/test';

import { TalkActionsMenuView } from './talk-actions-menu-view';

describe('TalkActionsMenuView', () => {
  const talk = {
    _id: 'talks:justification' as TalkWithSpeakerAndTopics['_id'],
    slug: 'justification',
    status: 'published',
    title: 'Justification',
  } as TalkWithSpeakerAndTopics;
  const talkUrl = buildTalkPath({
    speaker: { slug: 'john-piper' },
    slug: talk.slug,
  });

  async function openMenu(
    props: Partial<ComponentProps<typeof TalkActionsMenuView>> = {}
  ) {
    const result = render(
      <TalkActionsMenuView
        onDeleteAction={vi.fn()}
        onPublishAction={vi.fn()}
        onUnpublishAction={vi.fn()}
        talk={talk}
        {...props}
      />
    );

    await result.click(screen.getByRole('button', { name: 'More actions' }));

    return result;
  }

  it('shows View, Edit, Unpublish and Delete for a published talk', async () => {
    await openMenu({ talkUrl });

    expect(screen.getByRole('menuitem', { name: 'View' })).toHaveAttribute(
      'href',
      talkUrl
    );
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveAttribute(
      'href',
      buildTalkEditPath(talk._id)
    );
    expect(screen.getByRole('menuitem', { name: 'Unpublish' })).toBeVisible();
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
    expect(
      screen.queryByRole('menuitem', { name: 'Publish' })
    ).not.toBeInTheDocument();
  });

  it('shows Edit, Publish and Delete for a draft talk', async () => {
    await openMenu({ talk: { ...talk, status: 'draft' } });

    expect(
      screen.queryByRole('menuitem', { name: 'View' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toBeVisible();
    expect(screen.getByRole('menuitem', { name: 'Publish' })).toBeVisible();
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
  });

  it('unpublishes without leaving the manage list', async () => {
    const onPublishAction = vi.fn();
    const onUnpublishAction = vi.fn();
    const { click, router } = await openMenu({
      onPublishAction,
      onUnpublishAction,
      talkUrl,
    });

    await click(screen.getByRole('menuitem', { name: 'Unpublish' }));

    expect(onUnpublishAction).toHaveBeenCalledWith(talk._id);
    expect(onPublishAction).not.toHaveBeenCalled();
    expect(await screen.findByText('Talk unpublished')).toBeInTheDocument();
    expect(router.refresh).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('shows the plain failure toast when publishing fails', async () => {
    const { click, router } = await openMenu({
      onPublishAction: () =>
        Promise.resolve({
          errors: { mediaUrl: 'Media URL is required to publish' },
          success: false,
        }),
      talk: { ...talk, status: 'draft' },
    });

    await click(screen.getByRole('menuitem', { name: 'Publish' }));

    expect(
      await screen.findByText('Failed to publish talk')
    ).toBeInTheDocument();
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it('deletes after the title is typed, then shows a toast and returns to the list', async () => {
    const onDeleteAction = vi.fn();
    const { click, router, type } = await openMenu({ onDeleteAction });

    await click(screen.getByRole('menuitem', { name: 'Delete' }));
    await type(screen.getByTestId('delete-confirm-input'), talk.title);
    await click(screen.getByRole('button', { name: 'Delete' }));

    expect(onDeleteAction).toHaveBeenCalledWith(talk._id);
    expect(await screen.findByText('Talk deleted')).toBeInTheDocument();
    expect(router.push).toHaveBeenCalledWith(buildAdminListPath('talks'));
  });
});

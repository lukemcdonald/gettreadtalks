/// <reference types="vitest/globals" />

import type { TalkWithSpeakerAndTopics } from '@/features/talks/types';

import { toastManager } from '@/components/ui/primitives/toast';
import { buildTalkEditPath, buildTalkPath } from '@/features/talks/utils';
import { describe, expect, it, render, screen } from '@/test';

import { TalkActionsMenu } from './talk-actions-menu';

const { publishTalkAction, push, refresh, unpublishTalkAction } = vi.hoisted(
  () => ({
    publishTalkAction: vi.fn(),
    push: vi.fn(),
    refresh: vi.fn(),
    unpublishTalkAction: vi.fn(),
  })
);

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push,
    refresh,
  }),
}));

vi.mock('@/features/talks/actions/publish-talk', () => ({
  publishTalkAction,
}));

vi.mock('@/features/talks/actions/unpublish-talk', () => ({
  unpublishTalkAction,
}));

vi.mock('@/features/talks/hooks/use-destroy-talk', () => ({
  useDestroyTalk: () => ({
    destroyTalk: vi.fn(),
  }),
}));

vi.mock('@/components/ui/primitives/toast', () => ({
  toastManager: {
    add: vi.fn(),
  },
}));

describe('TalkActionsMenu', () => {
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

  async function openMenu(viewUrl?: string) {
    const { click } = render(<TalkActionsMenu talk={talk} talkUrl={viewUrl} />);

    await click(screen.getByRole('button', { name: 'More actions' }));

    return click;
  }

  it('shows View, Edit, Unpublish and Delete for a published talk', async () => {
    await openMenu(talkUrl);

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
    const { click } = render(
      <TalkActionsMenu talk={{ ...talk, status: 'draft' }} />
    );

    await click(screen.getByRole('button', { name: 'More actions' }));

    expect(
      screen.queryByRole('menuitem', { name: 'View' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toBeVisible();
    expect(screen.getByRole('menuitem', { name: 'Publish' })).toBeVisible();
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
  });

  it('unpublishes without leaving the manage list', async () => {
    unpublishTalkAction.mockResolvedValue({ data: null, success: true });

    const click = await openMenu(talkUrl);
    await click(screen.getByRole('menuitem', { name: 'Unpublish' }));

    expect(unpublishTalkAction).toHaveBeenCalledWith(talk._id);
    expect(publishTalkAction).not.toHaveBeenCalled();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
  });

  it('shows the plain failure toast when publishing fails', async () => {
    publishTalkAction.mockResolvedValue({
      errors: { mediaUrl: 'Media URL is required to publish' },
      success: false,
    });

    const { click } = render(
      <TalkActionsMenu talk={{ ...talk, status: 'draft' }} />
    );

    await click(screen.getByRole('button', { name: 'More actions' }));
    await click(screen.getByRole('menuitem', { name: 'Publish' }));

    expect(refresh).not.toHaveBeenCalled();
    expect(toastManager.add).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Failed to publish talk',
        type: 'error',
      })
    );
  });
});

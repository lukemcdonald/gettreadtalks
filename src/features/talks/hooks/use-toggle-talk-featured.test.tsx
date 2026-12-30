import type { updateTalkFeaturedAction } from '@/features/talks/actions/update-talk-featured';
import type { TalkId } from '@/features/talks/types';

import { USER_ERROR_MESSAGE } from '@/services/errors';
import { captureException } from '@/services/errors/client';
import { render, screen } from '@/test';

import { useToggleTalkFeatured } from './use-toggle-talk-featured';

vi.mock('@/services/errors/client', { spy: true });

const talk = {
  _id: 'talk-1' as TalkId,
  featured: false,
  slug: 'grace-abounding',
};

function FeaturedToggle({
  updateFeatured,
}: {
  updateFeatured: typeof updateTalkFeaturedAction;
}) {
  const { isFeatured, toggle } = useToggleTalkFeatured({
    talk,
    updateFeatured,
  });

  return (
    <button aria-pressed={isFeatured} onClick={toggle} type="button">
      Feature
    </button>
  );
}

describe('useToggleTalkFeatured', () => {
  it('reverts and shows the server error when the update fails', async () => {
    const { click } = render(
      <FeaturedToggle
        updateFeatured={() =>
          Promise.resolve({
            errors: { _form: 'Only admins can feature talks.' },
            success: false,
          })
        }
      />
    );

    await click(screen.getByRole('button', { name: 'Feature' }));

    expect(
      await screen.findByText('Only admins can feature talks.')
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Feature' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(captureException).not.toHaveBeenCalled();
  });

  it('reverts, shows a plain message and reports when the update throws', async () => {
    const failure = new Error('fetch failed: ECONNRESET');
    const { click } = render(
      <FeaturedToggle updateFeatured={() => Promise.reject(failure)} />
    );

    await click(screen.getByRole('button', { name: 'Feature' }));

    expect(await screen.findByText(USER_ERROR_MESSAGE)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Feature' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(captureException).toHaveBeenCalledExactlyOnceWith(
      failure,
      expect.objectContaining({ fingerprint: ['convex', 'updateTalkFeatured'] })
    );
  });
});

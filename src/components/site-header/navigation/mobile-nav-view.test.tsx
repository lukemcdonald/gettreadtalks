import type { AuthUser } from '@/services/auth/types';
import type { RenderOptions } from '@/test';

import { waitFor } from '@testing-library/react';

import { render, screen } from '@/test';

import { buildUser } from '../test.factory';
import { MobileNavView } from './mobile-nav-view';

describe('MobileNavView', () => {
  function setup(user: AuthUser | null, options?: RenderOptions) {
    return render(<MobileNavView isLoading={false} user={user} />, options);
  }

  it('shows account destinations for signed-in users', async () => {
    const { click } = setup(buildUser('user'));

    await click(screen.getByRole('button', { name: 'Open navigation menu' }));

    expect(screen.getByText('user@example.com')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Favorites' })).toHaveAttribute(
      'href',
      '/account/favorites'
    );
    expect(screen.getByRole('button', { name: 'Sign out' })).toHaveAttribute(
      'href',
      '/logout'
    );
    expect(
      screen.queryByRole('button', { name: 'Content' })
    ).not.toBeInTheDocument();
  });

  it('shows Content for admins', async () => {
    const { click } = setup(buildUser('admin'));

    await click(screen.getByRole('button', { name: 'Open navigation menu' }));

    expect(screen.getByRole('button', { name: 'Content' })).toHaveAttribute(
      'href',
      '/manage/talks'
    );
  });

  it('shows Sign In when signed out', async () => {
    const { click } = setup(null);

    await click(screen.getByRole('button', { name: 'Open navigation menu' }));

    expect(screen.getByRole('button', { name: 'Sign In' })).toHaveAttribute(
      'href',
      '/login'
    );
  });

  it('marks the current page and closes after choosing a link', async () => {
    const { click } = setup(null, { pathname: '/talks' });

    await click(screen.getByRole('button', { name: 'Open navigation menu' }));

    const talksLink = screen.getByRole('button', { name: 'Talks' });

    expect(talksLink).toHaveAttribute('aria-current', 'page');
    expect(
      screen.getByRole('dialog', { name: 'Navigation menu' })
    ).toBeVisible();

    await click(screen.getByRole('button', { name: 'Speakers' }));

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Navigation menu' })
      ).not.toBeInTheDocument();
    });
  });
});

import type { AuthUser } from '@/services/auth/types';

import { render, screen } from '@/test';

import { buildUser } from '../test.factory';
import { AccountMenuView } from './account-menu-view';

describe('AccountMenuView', () => {
  function setup(user: AuthUser | null) {
    return render(<AccountMenuView user={user} />);
  }

  it('shows Sign In when signed out', () => {
    setup(null);

    const signInLinks = screen.getAllByRole('link', { name: 'Sign In' });

    expect(signInLinks[0]).toHaveAttribute('href', '/login');
  });

  it('shows account destinations for signed-in users', async () => {
    const { click } = setup(buildUser('user'));

    await click(screen.getByRole('button', { name: 'Account menu' }));

    expect(screen.getByText('user@example.com')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Favorites' })).toHaveAttribute(
      'href',
      '/account/favorites'
    );
    expect(screen.getByRole('menuitem', { name: 'Finished' })).toHaveAttribute(
      'href',
      '/account/finished'
    );
    expect(screen.getByRole('menuitem', { name: 'Settings' })).toHaveAttribute(
      'href',
      '/account'
    );
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toHaveAttribute(
      'href',
      '/logout'
    );
    expect(
      screen.queryByRole('menuitem', { name: 'Content' })
    ).not.toBeInTheDocument();
  });

  it('shows Content for admins', async () => {
    const { click } = setup(buildUser('admin'));

    await click(screen.getByTestId('account-menu'));

    expect(screen.getByRole('menuitem', { name: 'Content' })).toHaveAttribute(
      'href',
      '/manage/talks'
    );
  });
});

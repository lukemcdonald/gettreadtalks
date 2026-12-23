'use client';

import type { User } from '@/services/auth/types';

import { AccountMenuView } from '@/components/site-header/account-menu/account-menu-view';
import { useCurrentUser } from '@/features/users/hooks/use-current-user';

export function AccountMenu({ initialUser }: { initialUser?: User | null }) {
  const { data: user } = useCurrentUser(initialUser);

  return <AccountMenuView user={user} />;
}

import { navigation } from 'next/cache';

import { AccountMenu } from '@/components/site-header/account-menu/account-menu';
import { getCurrentUser } from '@/services/auth/server';

/** Separate from the header, so only this part waits on auth. */
export async function AccountMenuServer() {
  await navigation();
  const user = await getCurrentUser();

  return <AccountMenu initialUser={user} />;
}

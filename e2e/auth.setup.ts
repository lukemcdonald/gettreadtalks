import { mkdir } from 'node:fs/promises';
import path from 'node:path';

import { expect, test as setup } from './fixtures/index.ts';
import { USER_STORAGE_STATE } from './fixtures/user-credentials.ts';

setup('authenticate', async ({ authPage, user }) => {
  await mkdir(path.dirname(USER_STORAGE_STATE), { recursive: true });
  await authPage.gotoLogin();
  await authPage.submit(user.email, user.password);
  await expect(authPage.page).toHaveURL(/\/account\/?$/u);
  await expect(authPage.accountMenu).toBeVisible();
  await authPage.page.context().storageState({ path: USER_STORAGE_STATE });
});

import { expect, test } from './fixtures/index.ts';
import {
  E2E_USER_SKIP_REASON,
  getE2eUser,
} from './fixtures/user-credentials.ts';

const user = getE2eUser();

test('User can sign in and log out', async ({ authPage, homePage }) => {
  test.skip(!user, E2E_USER_SKIP_REASON);
  if (!user) {
    return;
  }

  await homePage.goto();
  await authPage.signIn.click();
  await authPage.submit(user.email, user.password);

  await expect(authPage.page).toHaveURL(/\/account\/?$/u);

  await authPage.logOut();

  await expect(authPage.page).toHaveURL('/');
  await expect(authPage.signIn).toBeVisible();
});

test('New user can sign up, sign out, and sign back in', async ({
  authPage,
  baseURL,
}) => {
  // Creates a real account, so only run on PR previews: captcha is off there
  // and each preview has its own throwaway database.
  test.skip(
    !baseURL || !new URL(baseURL).hostname.endsWith('.vercel.app'),
    'Sign up runs only against a Vercel PR preview'
  );

  const email = `e2e+${Date.now()}@example.com`;
  const password = 'e2e-sign-up-password';

  await authPage.signUp(email, password);
  await expect(authPage.page).toHaveURL(/\/account\/?$/u);

  await authPage.logOut();
  await expect(authPage.signIn).toBeVisible();

  await authPage.signIn.click();
  await authPage.submit(email, password);
  await expect(authPage.page).toHaveURL(/\/account\/?$/u);
});

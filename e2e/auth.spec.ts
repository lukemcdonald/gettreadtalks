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

test('New user can sign up and is asked to open the emailed link', async ({
  authPage,
  baseURL,
}) => {
  // Creates a real account, so only run on PR previews, where each preview
  // has its own throwaway database. E2E cannot open the emailed link, so the
  // rest of sign-up is checked by hand.
  test.skip(
    !baseURL || !new URL(baseURL).hostname.endsWith('.vercel.app'),
    'Sign up runs only against a Vercel PR preview'
  );

  // Resend accepts this test address without delivering anything.
  const email = `delivered+e2e${Date.now()}@resend.dev`;

  await authPage.signUp(email, 'e2e-sign-up-password');
  await expect(authPage.emailLinkSent).toBeVisible();
});

import { expect, test } from './fixtures/index.ts';

test('Visitor cannot open admin edit', async ({ authPage, talksPage }) => {
  await talksPage.goto();
  await talksPage.openFirst();

  // On a full load, Sign In and Edit stream in from the same user lookup, so wait for Sign In first.
  await talksPage.page.reload();
  await expect(authPage.signIn).toBeVisible();
  await expect(talksPage.adminEdit).toHaveCount(0);

  await talksPage.gotoManageTalks();

  await expect(talksPage.page).toHaveURL(/\/login\?redirect=/u);
});

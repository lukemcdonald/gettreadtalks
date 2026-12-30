import { expect, test } from './fixtures/index.ts';

test('Visitor cannot open admin edit', async ({ talksPage }) => {
  await talksPage.goto();
  await talksPage.openFirst();

  // The Edit link streams in with the user, so wait until the page knows who that is.
  await expect(talksPage.favorite).toBeEnabled();
  await expect(talksPage.adminEdit).toHaveCount(0);

  await talksPage.gotoManageTalks();

  await expect(talksPage.page).toHaveURL(/\/login\?redirect=/u);
});

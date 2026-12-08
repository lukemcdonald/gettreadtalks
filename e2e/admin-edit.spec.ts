import { expect, test } from './fixtures/index.ts';

test('Visitor cannot open admin edit', async ({ talksPage }) => {
  await talksPage.goto();
  await talksPage.openFirst();

  await expect(talksPage.adminEdit).toHaveCount(0);

  await talksPage.gotoManageTalks();

  await expect(talksPage.page).toHaveURL(/\/login\?redirect=/u);
  await expect(talksPage.editor).toHaveCount(0);
});

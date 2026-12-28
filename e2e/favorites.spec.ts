import { expect, test } from './fixtures/index.ts';

test('User can sign in from favorites redirect', async ({
  authPage,
  favoritesPage,
  user,
}) => {
  await favoritesPage.goto();
  await authPage.submit(user.email, user.password);

  await expect(favoritesPage.page).toHaveURL(/\/account\/favorites\/?$/u);
});

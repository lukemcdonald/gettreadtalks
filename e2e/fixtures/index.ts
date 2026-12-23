import { test as base } from '@playwright/test';

import { AiPage } from '../pages/ai-page.ts';
import { AuthPage } from '../pages/auth-page.ts';
import { CollectionsPage } from '../pages/collections-page.ts';
import { FavoritesPage } from '../pages/favorites-page.ts';
import { HomePage } from '../pages/home-page.ts';
import { NotFoundPage } from '../pages/not-found-page.ts';
import { SearchPage } from '../pages/search-page.ts';
import { SpeakersPage } from '../pages/speakers-page.ts';
import { TalksPage } from '../pages/talks-page.ts';
import { TopicsPage } from '../pages/topics-page.ts';
import {
  E2E_USER_SKIP_REASON,
  getE2eUser,
  USER_STORAGE_STATE,
} from './user-credentials.ts';

export { expect } from '@playwright/test';

export function talkPath(talk: { slug: string; speakerSlug: string }) {
  return `/talks/${talk.speakerSlug}/${talk.slug}`;
}

interface Fixtures {
  aiPage: AiPage;
  authPage: AuthPage;
  collectionsPage: CollectionsPage;
  favoritesPage: FavoritesPage;
  homePage: HomePage;
  notFoundPage: NotFoundPage;
  searchPage: SearchPage;
  speakersPage: SpeakersPage;
  talksPage: TalksPage;
  topicsPage: TopicsPage;
  /** E2E user credentials. Skips the test when they are not set. */
  user: { email: string; password: string };
}

export const test = base.extend<Fixtures>({
  aiPage: async ({ page }, provide) => {
    await provide(new AiPage(page));
  },
  authPage: async ({ page }, provide) => {
    await provide(new AuthPage(page));
  },
  collectionsPage: async ({ page }, provide) => {
    await provide(new CollectionsPage(page));
  },
  context: async ({ baseURL, context }, provide, testInfo) => {
    const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

    if (bypassSecret && baseURL) {
      const { origin } = new URL(baseURL);

      await context.route(
        (url) => url.origin === origin,
        async (route) => {
          await route.continue({
            headers: {
              ...route.request().headers(),
              'x-vercel-protection-bypass': bypassSecret,
              'x-vercel-set-bypass-cookie': 'true',
            },
          });
        }
      );
    }

    await provide(context);

    // Convex Auth rotates the refresh token and revokes a session whose old
    // token keeps coming back, so hand the rotated cookies to the next test
    // instead of replaying the ones saved at setup. Safe because CI runs one worker.
    if (testInfo.project.use.storageState === USER_STORAGE_STATE) {
      await context.storageState({ path: USER_STORAGE_STATE });
    }
  },
  favoritesPage: async ({ page }, provide) => {
    await provide(new FavoritesPage(page));
  },
  homePage: async ({ page }, provide) => {
    await provide(new HomePage(page));
  },
  notFoundPage: async ({ page }, provide) => {
    await provide(new NotFoundPage(page));
  },
  searchPage: async ({ page }, provide) => {
    await provide(new SearchPage(page));
  },
  speakersPage: async ({ page }, provide) => {
    await provide(new SpeakersPage(page));
  },
  talksPage: async ({ page }, provide) => {
    await provide(new TalksPage(page));
  },
  topicsPage: async ({ page }, provide) => {
    await provide(new TopicsPage(page));
  },
  // oxlint-disable-next-line no-empty-pattern -- Playwright reads fixture names from the destructured first argument
  user: async ({}, provide, testInfo) => {
    const user = getE2eUser();

    if (!user) {
      testInfo.skip(true, E2E_USER_SKIP_REASON);
      return;
    }

    await provide(user);
  },
});

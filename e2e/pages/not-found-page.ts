import type { Locator, Page } from '@playwright/test';

export class NotFoundPage {
  readonly page: Page;
  readonly trySearching: Locator;

  constructor(page: Page) {
    this.page = page;
    this.trySearching = page.getByRole('button', { name: 'Try searching' });
  }

  async gotoUnknown() {
    return await this.page.goto('/this-page-does-not-exist');
  }
}

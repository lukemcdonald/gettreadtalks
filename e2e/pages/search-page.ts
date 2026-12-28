import type { Locator, Page } from '@playwright/test';

export class SearchPage {
  readonly cta: Locator;
  readonly input: Locator;
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.cta = page.getByTestId('search-cta').filter({ visible: true });
    this.input = page.getByRole('combobox', {
      name: 'Search talks, speakers, topics, and more',
    });
  }

  dropdownResult(name: string) {
    return this.page.getByRole('option', { name });
  }

  async goto(query: string) {
    await this.page.goto(`/search?search=${encodeURIComponent(query)}`);
  }

  result(name: string) {
    return this.page.getByRole('link', { name });
  }

  async searchFor(query: string) {
    await this.cta.click();
    await this.input.fill(query);
  }
}

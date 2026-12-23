import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

export class TalksPage {
  readonly adminEdit: Locator;
  readonly createEditor: Locator;
  readonly editor: Locator;
  readonly favorite: Locator;
  readonly firstTalk: Locator;
  readonly newTalk: Locator;
  readonly page: Page;
  readonly publishDate: Locator;
  readonly search: Locator;
  readonly studyPanel: Locator;
  readonly studyTab: Locator;
  readonly talkCards: Locator;
  readonly talkHeading: Locator;
  readonly transcript: Locator;
  readonly transcriptTab: Locator;

  constructor(page: Page) {
    this.page = page;
    // Streamed SSR can briefly leave hidden copies outside #main.
    this.adminEdit = page.getByTestId('admin-edit').filter({ visible: true });
    this.createEditor = page
      .getByTestId('create-talk-editor')
      .filter({ visible: true });
    this.editor = page.getByTestId('talk-editor').filter({ visible: true });
    this.favorite = page.getByTestId('favorite-talk');
    this.newTalk = page.getByTestId('new-talk').filter({ visible: true });
    this.publishDate = this.editor.getByTestId('publish-date');
    this.search = page.getByRole('searchbox', { name: 'Search' });
    this.studyPanel = this.editor.getByTestId('edit-talk-study-panel');
    this.studyTab = this.editor.getByTestId('edit-talk-tab-study');
    this.talkCards = page.getByRole('link').and(page.getByTestId('talk-card'));
    this.firstTalk = this.talkCards.first();
    this.transcript = this.editor.getByTestId('talk-transcript');
    this.transcriptTab = this.editor.getByTestId('edit-talk-tab-transcript');
    this.talkHeading = page.getByRole('heading', { level: 1 });
  }

  async clearFavorite() {
    // The button reads unpressed while its state loads, so wait for it first.
    await expect(this.favorite).toBeEnabled();

    if ((await this.favorite.getAttribute('aria-pressed')) === 'true') {
      await this.toggleFavorite();
    }

    await expect(this.favorite).toHaveAttribute('aria-pressed', 'false');
  }

  async filterByFormat(label: string) {
    await this.page.getByLabel('Format').filter({ visible: true }).click();
    await this.page.getByRole('option', { exact: true, name: label }).click();
  }

  async fillCreateTalk({
    mediaUrl,
    speakerQuery,
    title,
  }: {
    mediaUrl: string;
    speakerQuery: string;
    title: string;
  }) {
    await this.createEditor.getByLabel('Title').fill(title);
    await this.createEditor
      .getByPlaceholder('Search speakers...')
      .fill(speakerQuery);
    await this.page.getByRole('option').first().click();
    await this.createEditor.getByLabel('Media URL').fill(mediaUrl);
  }

  async fillPublishDate(value: string) {
    await this.publishDate.fill(value);
  }

  async gotoManageTalks() {
    await this.page.goto('/manage/talks');
  }

  getEditTalkId() {
    const talkId = new URL(this.page.url()).pathname.match(
      /^\/manage\/talks\/(?<talkId>[^/]+)$/u
    )?.groups?.talkId;

    if (!talkId) {
      throw new Error('Expected a talk editor url');
    }

    return talkId;
  }

  async getTalkHrefs() {
    const hrefs = await this.talkCards.evaluateAll((cards) =>
      cards.map((card) => card.getAttribute('href') ?? '')
    );

    return hrefs;
  }

  async goto() {
    await this.page.goto('/talks');
  }

  async gotoEditor(talkId: string, tab?: 'study' | 'transcript') {
    await this.page.goto(`/manage/talks/${talkId}${tab ? `?tab=${tab}` : ''}`);
  }

  async openAdminEdit() {
    await this.adminEdit.click();
  }

  async openFirst() {
    await this.openTalkAt(0);
  }

  async openNewTalk() {
    await this.newTalk.click();
  }

  async openStudyTab() {
    await this.studyTab.click();
  }

  async openTranscriptTab() {
    await this.transcriptTab.click();
  }

  async openTalkAt(index: number) {
    await this.talkCards.nth(index).click();
    await this.page.waitForURL(/\/talks\/[^/]+\/[^/]+$/u);
  }

  /** Saves every changed part of a published talk and waits for the save to finish. */
  async saveChanges() {
    const save = this.editor.getByTestId('editor-save');

    await save.click();
    await expect(save).toHaveAttribute(
      'data-save-state',
      'saved',
      // Save runs details, study and transcript in sequence.
      { timeout: 30_000 }
    );
  }

  async searchFor(query: string) {
    await this.search.fill(query);
  }

  async submitCreateTalk() {
    await this.waitForServerAction(() =>
      this.createEditor.getByTestId('editor-save').click()
    );
  }

  async toggleFavorite() {
    const revalidated = this.page.waitForResponse((response) => {
      const request = response.request();
      const isRevalidation =
        request.method() === 'POST' &&
        Boolean(request.headers()['next-action']);

      return isRevalidation;
    });

    await this.favorite.click();
    await revalidated;
  }

  async waitForServerAction(action: () => Promise<void>) {
    const completed = this.page.waitForResponse((response) => {
      const request = response.request();
      const isMutation =
        request.method() === 'POST' &&
        Boolean(request.headers()['next-action']);

      return isMutation;
    });

    await action();
    await completed;
  }
}

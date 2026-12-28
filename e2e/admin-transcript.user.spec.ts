import { PREVIEW_TALKS } from '../convex/previewFixtures.ts';
import { expect, talkPath, test } from './fixtures/index.ts';

test('Admin can save a talk transcript', async ({ talksPage }) => {
  await talksPage.page.goto(talkPath(PREVIEW_TALKS.ROMANS_8));
  await talksPage.openAdminEdit();

  await talksPage.openTranscriptTab();

  const { transcript } = talksPage;
  const savedText = `E2E transcript ${Date.now()}`;

  await transcript.fill(savedText);

  const talkId = talksPage.getEditTalkId();
  await talksPage.saveChanges();
  await talksPage.gotoEditor(talkId, 'transcript');

  await expect(transcript).toHaveValue(savedText);
});

import { describe, expect, it } from 'vitest';

import { buildStudyGuidePdf } from './study-guide-document';

function countPages(pdf: Buffer) {
  return pdf.toString('latin1').match(/\/Type \/Page\b/gu)?.length ?? 0;
}

function buildStudy(questionCount: number) {
  const questions = Array.from(
    { length: questionCount },
    (_, index) => `- Question ${index + 1} about the passage?`
  ).join('\n');

  return `## Main points\n\n### Point\nA sentence.\n\n## Questions\n\n${questions}\n\n## Next step\n\nGo home.`;
}

const talk = {
  speakerName: 'Mary Smith',
  summary: null,
  talkUrl: 'https://www.gettreadtalks.com/talks/mary-smith/example',
  title: 'Example',
};

describe('buildStudyGuidePdf', () => {
  it('fits a typical study on one sheet', async () => {
    const pdf = await buildStudyGuidePdf({ ...talk, studyBody: buildStudy(3) });

    expect(countPages(pdf)).toBe(2);
  });

  it('drops Notes instead of printing a page for them alone', async () => {
    const pdf = await buildStudyGuidePdf({ ...talk, studyBody: buildStudy(6) });

    expect(countPages(pdf)).toBe(2);
  });
});

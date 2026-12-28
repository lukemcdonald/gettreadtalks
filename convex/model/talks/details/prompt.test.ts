import { buildTalkDetailsPrompt } from './prompt';

const INPUT = {
  scripture: '',
  sourceDescription: '',
  sourceTitle: '',
  speaker: 'John Owen',
  title: 'Untitled',
  topics: [{ slug: 'grace', title: 'Grace' }],
  transcript: 'A sermon on grace.',
};

describe('buildTalkDetailsPrompt', () => {
  it('adds the video title after the speaker for speaker matching', () => {
    const prompt = buildTalkDetailsPrompt({
      ...INPUT,
      sourceTitle: 'John Piper | Romans 8',
    });

    expect(prompt).toContain(
      'speaker: John Owen\nvideo title: John Piper | Romans 8\n'
    );
  });

  it('leaves the description out when there is none', () => {
    const prompt = buildTalkDetailsPrompt(INPUT);

    expect(prompt).toBe(
      [
        'current title: Untitled',
        'speaker: John Owen',
        'current scripture: (empty)',
        'topics (slug: title):',
        'grace: Grace',
        'transcript:',
        'A sermon on grace.',
      ].join('\n')
    );
  });
});

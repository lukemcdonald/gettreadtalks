import type { TalkId } from '@/features/talks/types';

import { describe, expect, it } from 'vitest';

import {
  buildStudyGuideFilename,
  buildTalkEditPath,
  buildTalkListItemsJsonLd,
  buildTalkPath,
  buildTalksPath,
  formatTalkByline,
  formatTalkFormat,
  formatTalkMetaDescription,
  formatTranscriptFetchFailure,
  getEditTalkTab,
  getStudyGuideSides,
  getStudyJumpLinks,
  getStudyParts,
  getSummaryLead,
  isTranscriptFetchCoolingDown,
} from './utils';

describe('buildTalkPath', () => {
  it('nests the talk under the speaker slug', () => {
    expect(
      buildTalkPath({
        speaker: { slug: 'lloyd-jones' },
        slug: 'the-cross',
      })
    ).toBe('/talks/lloyd-jones/the-cross');
  });

  it('falls back to the talk slug when speaker is missing', () => {
    expect(buildTalkPath({ slug: 'orphan' })).toBe('/talks/orphan');
  });
});

describe('buildTalkEditPath', () => {
  const talkId = 'talks:the-cross' as TalkId;

  it('builds the editor url with the tab in the query', () => {
    expect(buildTalkEditPath(talkId)).toBe('/manage/talks/talks:the-cross');
    expect(buildTalkEditPath(talkId, 'content')).toBe(
      '/manage/talks/talks:the-cross'
    );
    expect(buildTalkEditPath(talkId, 'study')).toBe(
      '/manage/talks/talks:the-cross?tab=study'
    );
    expect(buildTalkEditPath(talkId, 'transcript')).toBe(
      '/manage/talks/talks:the-cross?tab=transcript'
    );
  });
});

describe('getEditTalkTab', () => {
  it('reads the editor tab from the tab query value', () => {
    expect(getEditTalkTab('study')).toBe('study');
    expect(getEditTalkTab('transcript')).toBe('transcript');
    expect(getEditTalkTab(null)).toBe('content');
    expect(getEditTalkTab('unknown')).toBe('content');
  });
});

describe('buildTalksPath', () => {
  it('appends a featured query when requested', () => {
    expect(buildTalksPath({ query: { featured: true } })).toBe(
      '/talks?featured=true'
    );
  });
});

describe('buildTalkListItemsJsonLd', () => {
  it('uses a talk url when the speaker is present', () => {
    const [item] = buildTalkListItemsJsonLd([
      {
        slug: 'the-cross',
        speaker: { slug: 'lloyd-jones' },
        title: 'The Cross',
      },
    ]);

    if (!item) {
      throw new Error('expected list item');
    }

    expect(item.item).toMatch(/^https:\/\//u);
    expect(item.url).toMatch(/^https:\/\//u);
  });

  it('omits the talk url when the speaker is missing', () => {
    const [item] = buildTalkListItemsJsonLd([
      { slug: 'orphan', speaker: null, title: 'Orphan talk' },
    ]);

    if (!item) {
      throw new Error('expected list item');
    }

    expect(item.url).toBeUndefined();
  });
});

describe('isTranscriptFetchCoolingDown', () => {
  const retryAfter = Date.UTC(2026, 9, 24, 20, 0, 0);
  const now = retryAfter - 1000;

  it('cools down failed fetches until retryAfter passes', () => {
    const fetch = { retryAfter, status: 'failed' };

    expect(isTranscriptFetchCoolingDown(fetch, now)).toBe(true);
    expect(isTranscriptFetchCoolingDown(fetch, retryAfter)).toBe(false);
    expect(isTranscriptFetchCoolingDown({ status: 'failed' }, now)).toBe(false);
  });
});

describe('formatTranscriptFetchFailure with a cost', () => {
  const creditsResetAt = Date.UTC(2026, 11, 1, 12);

  it('names the length, estimate, credits left and reset date', () => {
    const text = formatTranscriptFetchFailure({
      cost: {
        creditsLeft: 100,
        creditsResetAt,
        durationSeconds: 2501,
        estimatedCredits: 42,
      },
      errorCode: 'NEEDS_CONFIRMATION',
      message: 'Needs confirmation.',
    });

    expect(text).toMatch(/^Needs confirmation\. /u);
    expect(text).toContain('About 42 minutes, about 42 credits.');
    expect(text).toContain('100 credits left.');
    expect(text).toMatch(/Credits reset \S.*2026/u);
  });

  it('says the cost is unknown and still names credits left', () => {
    const text = formatTranscriptFetchFailure({
      cost: { creditsLeft: 100, creditsResetAt },
      errorCode: 'NEEDS_CONFIRMATION',
      message: 'Needs confirmation.',
    });

    expect(text).toContain('Cost unknown.');
    expect(text).toContain('100 credits left.');
    expect(text).toMatch(/Credits reset \S.*2026/u);
  });

  it('names the shortfall when over budget, without a separate retry time', () => {
    const text = formatTranscriptFetchFailure({
      cost: { creditsLeft: 30, creditsResetAt, estimatedCredits: 84 },
      errorCode: 'OVER_BUDGET',
      message: 'Over budget.',
      retryAfter: creditsResetAt,
    });

    expect(text).toContain('Short by 54 credits.');
    expect(text).toMatch(/Credits reset \S.*2026/u);
    expect(text).not.toContain('Try again after');
  });
});

describe('formatTalkFormat', () => {
  it('returns the display label for each format', () => {
    expect(formatTalkFormat('debate')).toBe('Debate');
    expect(formatTalkFormat('lecture')).toBe('Lecture');
    expect(formatTalkFormat('panel-discussion')).toBe('Panel discussion');
    expect(formatTalkFormat('qa')).toBe('Q&A');
    expect(formatTalkFormat('sermon')).toBe('Sermon');
    expect(formatTalkFormat('street-evangelism')).toBe('Street evangelism');
    expect(formatTalkFormat('testimony')).toBe('Testimony');
  });
});

describe('formatTalkMetaDescription', () => {
  it('returns nothing when there is no summary or talk', () => {
    expect(formatTalkMetaDescription(null)).toBeUndefined();
    expect(formatTalkMetaDescription('   ')).toBeUndefined();
  });

  it('collapses whitespace and keeps a short summary whole', () => {
    expect(
      formatTalkMetaDescription('Justification is a gift,\n\nnot a wage.')
    ).toBe('Justification is a gift, not a wage.');
  });
});

describe('getStudyJumpLinks', () => {
  it('links each top-level heading in order and ignores deeper ones', () => {
    const body = [
      '## Main points',
      '### A father who runs',
      'Body.',
      '## Key passages',
      '#### Luke 15:20',
      '## Questions',
      '- One?',
      '## Next step',
    ].join('\n');

    expect(getStudyJumpLinks(body)).toEqual([
      { href: '#main-points', label: 'Main points' },
      { href: '#key-passages', label: 'Key passages' },
      { href: '#questions', label: 'Questions' },
      { href: '#next-step', label: 'Next step' },
    ]);
  });

  it('builds clean slugs from punctuation and extra spaces', () => {
    expect(getStudyJumpLinks("##   What now?  It's yours!  ")).toEqual([
      { href: '#what-now-its-yours', label: "What now?  It's yours!" },
    ]);
  });

  it('accepts headings indented up to three spaces', () => {
    expect(getStudyJumpLinks('   ## Questions\n    ## Code block')).toEqual([
      { href: '#questions', label: 'Questions' },
    ]);
  });

  it('uses the rendered text of headings with inline Markdown', () => {
    expect(
      getStudyJumpLinks(
        '## **Main** points\n## See [Luke 15](https://example.com)'
      )
    ).toEqual([
      { href: '#main-points', label: 'Main points' },
      { href: '#see-luke-15', label: 'See Luke 15' },
    ]);
  });

  it('returns no links for empty or missing Markdown', () => {
    expect(getStudyJumpLinks('')).toEqual([]);
    expect(getStudyJumpLinks(null)).toEqual([]);
  });
});

const FULL_STUDY = [
  '## Main points',
  '### A father who runs',
  'Body.',
  '## Key passages',
  '### Luke 15:20',
  'Note.',
  '## Questions',
  '- One?',
  '## Next step',
  'Go.',
].join('\n');

describe('getStudyParts', () => {
  it('splits a full study into labeled parts in order', () => {
    expect(getStudyParts(FULL_STUDY)).toEqual([
      {
        label: 'Main points',
        markdown: '## Main points\n### A father who runs\nBody.\n',
      },
      {
        label: 'Key passages',
        markdown: '## Key passages\n### Luke 15:20\nNote.\n',
      },
      { label: 'Questions', markdown: '## Questions\n- One?\n' },
      { label: 'Next step', markdown: '## Next step\nGo.' },
    ]);
  });

  it('keeps text before the first heading as an unlabeled part', () => {
    expect(getStudyParts('Intro.\n## Questions\n- One?')).toEqual([
      { label: null, markdown: 'Intro.\n' },
      { label: 'Questions', markdown: '## Questions\n- One?' },
    ]);
  });

  it('splits indented headings and headings with closing hashes', () => {
    expect(
      getStudyParts('   ## Main points ##\nA.\n## Questions #\n- B?').map(
        (part) => part.label
      )
    ).toEqual(['Main points', 'Questions']);
  });

  it('returns no parts for empty or missing Markdown', () => {
    expect(getStudyParts('  ')).toEqual([]);
    expect(getStudyParts(null)).toEqual([]);
  });
});

describe('getStudyGuideSides', () => {
  const labelsOf = (parts: { label: string | null }[]) =>
    parts.map((part) => part.label);

  it('puts questions and next step on the back and the rest on the front', () => {
    const { back, front } = getStudyGuideSides(FULL_STUDY);

    expect(labelsOf(front)).toEqual(['Main points', 'Key passages']);
    expect(labelsOf(back)).toEqual(['Questions', 'Next step']);
  });

  it('matches back headings regardless of case', () => {
    const { back } = getStudyGuideSides(
      '## QUESTIONS\n- A?\n## next step\nGo.'
    );

    expect(labelsOf(back)).toEqual(['QUESTIONS', 'next step']);
  });

  it('puts a study with no headings on the front', () => {
    expect(getStudyGuideSides('Just text.')).toEqual({
      back: [],
      front: [{ label: null, markdown: 'Just text.' }],
    });
  });

  it('puts only next step on the back when questions are missing', () => {
    const { back } = getStudyGuideSides(
      '## Main points\nA.\n## Next step\nGo.'
    );

    expect(labelsOf(back)).toEqual(['Next step']);
  });
});

describe('buildStudyGuideFilename', () => {
  it('names the file after the talk title', () => {
    expect(buildStudyGuideFilename('Grace & Truth: Part 1')).toBe(
      'grace-truth-part-1-study-guide.pdf'
    );
  });

  it('falls back to a plain name when the title has no usable characters', () => {
    expect(buildStudyGuideFilename('?!')).toBe('study-guide.pdf');
  });
});

describe('getSummaryLead', () => {
  it('returns the first paragraph with surrounding blank lines removed', () => {
    expect(
      getSummaryLead(
        '\n  \nSetting and thesis.  \n\nThe argument.\n\nThe close.'
      )
    ).toBe('Setting and thesis.');
  });

  it('returns null when there is no summary text', () => {
    expect(getSummaryLead(null)).toBeNull();
    expect(getSummaryLead(' \n ')).toBeNull();
  });
});

describe('formatTalkByline', () => {
  it('joins the speaker and scripture like the talk card', () => {
    expect(formatTalkByline('Mary Smith', 'Luke 15:11-32')).toBe(
      'Mary Smith · Luke 15:11-32'
    );
  });

  it('shows only the speaker when there is no scripture', () => {
    expect(formatTalkByline('Mary Smith')).toBe('Mary Smith');
  });
});

import type { TalkId } from '@/features/talks/types';

import { describe, expect, it } from '@/test';

import {
  buildTalkEditPath,
  buildTalkListItemsJsonLd,
  buildTalkPath,
  buildTalksPath,
  formatTalkFormat,
  formatTalkMetaDescription,
  formatTranscriptFetchFailure,
  getEditTalkTab,
  getStudyJumpLinks,
  isTranscriptFetchCoolingDown,
  shouldAutoFetchTalkTranscript,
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

  it('builds the content, study, and transcript edit urls', () => {
    expect(buildTalkEditPath(talkId)).toBe('/talks/edit/talks:the-cross');
    expect(buildTalkEditPath(talkId, 'content')).toBe(
      '/talks/edit/talks:the-cross'
    );
    expect(buildTalkEditPath(talkId, 'study')).toBe(
      '/talks/edit/talks:the-cross/study'
    );
    expect(buildTalkEditPath(talkId, 'transcript')).toBe(
      '/talks/edit/talks:the-cross/transcript'
    );
  });
});

describe('shouldAutoFetchTalkTranscript', () => {
  const youtube = 'https://www.youtube.com/watch?v=jNQXAC9IVRw';

  it('fetches after create when media has a source and no fetch exists', () => {
    expect(
      shouldAutoFetchTalkTranscript({
        autoFetch: true,
        fetch: null,
        hasTranscript: false,
        mediaUrl: youtube,
      })
    ).toBe(true);
  });

  it('does not fetch on a normal edit open or while loading', () => {
    expect(
      shouldAutoFetchTalkTranscript({
        autoFetch: false,
        fetch: null,
        hasTranscript: false,
        mediaUrl: youtube,
      })
    ).toBe(false);
    expect(
      shouldAutoFetchTalkTranscript({
        autoFetch: true,
        fetch: undefined,
        hasTranscript: false,
        mediaUrl: youtube,
      })
    ).toBe(false);
  });

  it('does not fetch twice or without a transcript source', () => {
    expect(
      shouldAutoFetchTalkTranscript({
        autoFetch: true,
        fetch: { status: 'pending' },
        hasTranscript: false,
        mediaUrl: youtube,
      })
    ).toBe(false);
    expect(
      shouldAutoFetchTalkTranscript({
        autoFetch: true,
        fetch: null,
        hasTranscript: true,
        mediaUrl: youtube,
      })
    ).toBe(false);
    expect(
      shouldAutoFetchTalkTranscript({
        autoFetch: true,
        fetch: null,
        hasTranscript: false,
        mediaUrl: 'not a url',
      })
    ).toBe(false);
  });
});

describe('getEditTalkTab', () => {
  it('reads the edit tab from the edit url', () => {
    expect(getEditTalkTab('/talks/edit/talks:the-cross')).toBe('content');
    expect(getEditTalkTab('/talks/edit/talks:the-cross/study')).toBe('study');
    expect(getEditTalkTab('/talks/edit/talks:the-cross/transcript')).toBe(
      'transcript'
    );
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
    expect(text).toMatch(/Credits reset Dec 1, 2026/u);
  });

  it('says the cost is unknown and still names credits left', () => {
    const text = formatTranscriptFetchFailure({
      cost: { creditsLeft: 100, creditsResetAt },
      errorCode: 'NEEDS_CONFIRMATION',
      message: 'Needs confirmation.',
    });

    expect(text).toContain('Cost unknown.');
    expect(text).toContain('100 credits left.');
    expect(text).toMatch(/Credits reset Dec 1, 2026/u);
  });

  it('names the shortfall when over budget, without a separate retry time', () => {
    const text = formatTranscriptFetchFailure({
      cost: { creditsLeft: 30, creditsResetAt, estimatedCredits: 84 },
      errorCode: 'OVER_BUDGET',
      message: 'Over budget.',
      retryAfter: creditsResetAt,
    });

    expect(text).toContain('Short by 54 credits.');
    expect(text).toMatch(/Credits reset Dec 1, 2026/u);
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

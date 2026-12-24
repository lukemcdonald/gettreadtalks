import { describe, expect, it } from 'vitest';

import {
  getVideoId,
  hasTalkTranscriptSource,
  listMediaUrlForms,
  normalizeMediaUrl,
} from './videoUrl';

describe('getVideoId', () => {
  it.each([
    {
      expected: { id: 'a1SQSEiYDDs', service: 'youtube' },
      url: 'https://www.youtube.com/live/a1SQSEiYDDs',
    },
    {
      expected: { id: '123456789', service: 'vimeo' },
      url: 'https://vimeo.com/123456789',
    },
    {
      expected: null,
      url: 'https://www.loom.com/share/0123456789abcdef0123456789abcdef',
    },
    {
      expected: null,
      url: 'https://example.com/talk.mp3',
    },
  ] as const)('reads $url', ({ expected, url }) => {
    expect(getVideoId(url)).toEqual(expected);
  });
});

describe('hasTalkTranscriptSource', () => {
  it.each([
    { expected: true, url: 'https://www.youtube.com/watch?v=jNQXAC9IVRw' },
    { expected: true, url: 'https://vimeo.com/123456789' },
    { expected: true, url: ' http://example.com/talk.mp3 ' },
    { expected: false, url: 'ftp://example.com/talk.mp3' },
    { expected: false, url: 'not a url' },
    { expected: false, url: '' },
  ])('reads $url as $expected', ({ expected, url }) => {
    expect(hasTalkTranscriptSource(url)).toBe(expected);
  });
});

describe('media URL forms', () => {
  it('treats YouTube links as one video, whatever tracking they carry', () => {
    const url = 'https://youtu.be/HJRECCqWQTE?si=abc';

    expect(normalizeMediaUrl(url)).toBe(
      'https://www.youtube.com/watch?v=HJRECCqWQTE'
    );
    expect(listMediaUrlForms(url)).toEqual([
      url,
      'https://www.youtube.com/watch?v=HJRECCqWQTE',
      'https://youtu.be/HJRECCqWQTE',
      'https://www.youtube.com/live/HJRECCqWQTE',
    ]);
  });

  it.each([
    'https://vimeo.com/123456789/unlisted-hash',
    'https://www.youtube.com/playlist?list=PL12345678901',
    'https://example.com/talk.mp3',
  ])('leaves %s as given', (url) => {
    expect(normalizeMediaUrl(` ${url} `)).toBe(url);
    expect(listMediaUrlForms(url)).toEqual([url]);
  });
});

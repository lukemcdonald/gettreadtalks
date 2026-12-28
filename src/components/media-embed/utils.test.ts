import {
  buildMediaJsonLd,
  detectMediaType,
  preferItemsWithVideoThumbnails,
} from './utils';

describe('detectMediaType', () => {
  it.each([
    ['https://example.com/talk.ogg', 'audio'],
    ['https://example.com/talk.ogg?x=1', 'audio'],
    ['https://example.com/talk.mp4', 'video'],
    ['https://example.com/talk.webm', 'video'],
    ['https://example.com/talk.mov', 'video'],
  ])('classes %s as %s', (url, type) => {
    expect(detectMediaType(url).type).toBe(type);
  });
});

describe('buildMediaJsonLd', () => {
  const SITE_THUMBNAIL_URL = 'https://www.gettreadtalks.com/talks/og.png';
  const describeMedia = (url?: string) =>
    buildMediaJsonLd(url, { thumbnailUrl: SITE_THUMBNAIL_URL });

  it.each([
    [
      'https://www.youtube.com/watch?v=jNQXAC9IVRw',
      {
        embedUrl: 'https://www.youtube.com/embed/jNQXAC9IVRw',
        thumbnailUrl: [
          'https://img.youtube.com/vi/jNQXAC9IVRw/hqdefault.jpg',
          SITE_THUMBNAIL_URL,
        ],
      },
    ],
    [
      'https://vimeo.com/123456789',
      {
        embedUrl: 'https://player.vimeo.com/video/123456789',
        thumbnailUrl: [
          'https://vumbnail.com/123456789.jpg',
          SITE_THUMBNAIL_URL,
        ],
      },
    ],
    [
      'https://example.com/talk.mp4',
      {
        contentUrl: 'https://example.com/talk.mp4',
        thumbnailUrl: [SITE_THUMBNAIL_URL],
      },
    ],
  ])('describes %s as a VideoObject', (url, expected) => {
    expect(describeMedia(url)).toEqual({
      '@type': 'VideoObject',
      ...expected,
    });
  });

  it('uses AudioObject for audio and omits a media object otherwise', () => {
    expect(describeMedia('https://example.com/talk.mp3')?.['@type']).toBe(
      'AudioObject'
    );
    expect(describeMedia()).toBeUndefined();
    expect(describeMedia('https://example.com/notes')).toBeUndefined();
  });
});

describe('preferItemsWithVideoThumbnails', () => {
  it('prefers items that have a video thumbnail', () => {
    const items = [
      { mediaUrl: 'https://example.com/talk.mp3', title: 'audio' },
      {
        mediaUrl: 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
        title: 'video',
      },
    ];

    expect(preferItemsWithVideoThumbnails(items)).toEqual([items[1]]);
  });

  it('falls back to the full list when nothing has a thumbnail', () => {
    const items = [
      { mediaUrl: 'https://example.com/talk.mp3', title: 'audio-a' },
      { mediaUrl: 'https://example.com/talk-2.mp3', title: 'audio-b' },
    ];

    expect(preferItemsWithVideoThumbnails(items)).toEqual(items);
  });
});

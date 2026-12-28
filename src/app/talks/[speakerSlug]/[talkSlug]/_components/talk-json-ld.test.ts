import { buildTalkJsonLd } from './talk-json-ld';

const speaker = { firstName: 'Martyn', lastName: 'Lloyd-Jones' };

describe('buildTalkJsonLd', () => {
  it('gives VideoObject a thumbnail, a playback url, and an absolute page url', () => {
    const result = buildTalkJsonLd({
      speaker,
      speakerSlug: 'lloyd-jones',
      talk: {
        mediaUrl: 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
        title: 'The Cross',
      },
      talkSlug: 'the-cross',
    });

    expect(result['@type']).toBe('VideoObject');
    expect('thumbnailUrl' in result).toBe(true);
    expect('embedUrl' in result || 'contentUrl' in result).toBe(true);
    expect(result.url).toMatch(/^https:\/\//u);
  });

  it('uses CreativeWork when media is missing', () => {
    const missing = buildTalkJsonLd({
      speaker,
      speakerSlug: 'lloyd-jones',
      talk: { title: 'The Cross' },
      talkSlug: 'the-cross',
    });

    expect(missing['@type']).toBe('CreativeWork');
  });

  it('uses publishedAt for uploadDate', () => {
    const result = buildTalkJsonLd({
      speaker,
      speakerSlug: 'lloyd-jones',
      talk: {
        publishedAt: Date.UTC(2020, 0, 15),
        title: 'The Cross',
      },
      talkSlug: 'the-cross',
    });

    expect(result.uploadDate).toBe('2020-01-15T00:00:00.000Z');
  });

  it('omits uploadDate when publishedAt is missing', () => {
    const result = buildTalkJsonLd({
      speaker,
      speakerSlug: 'lloyd-jones',
      talk: { title: 'The Cross' },
      talkSlug: 'the-cross',
    });

    expect('uploadDate' in result).toBe(false);
  });
});

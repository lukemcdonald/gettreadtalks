import { describe, expect, it } from 'vitest';

import { blanksToNull } from './schemas';

describe('blanksToNull', () => {
  it('sends blank and missing fields as null so Convex clears them', () => {
    const values: { description: string; talkId?: string } = {
      description: '',
    };

    expect(blanksToNull(values, ['description', 'talkId'])).toEqual({
      description: null,
      talkId: null,
    });
  });

  it('keeps filled fields, including zero, and leaves out unlisted ones', () => {
    const values = { collectionOrder: 0, name: '', url: 'https://example.com' };

    expect(blanksToNull(values, ['collectionOrder', 'url'])).toEqual({
      collectionOrder: 0,
      url: 'https://example.com',
    });
  });
});

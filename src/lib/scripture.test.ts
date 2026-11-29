import { describe, expect, it } from 'vitest';

import { buildEsvPassageUrl } from './scripture';

describe('buildEsvPassageUrl', () => {
  it('keeps the reference in one path segment', () => {
    expect(buildEsvPassageUrl('  1 Corinthians  15:1-4 ')).toBe(
      'https://www.esv.org/1+Corinthians+15:1-4/'
    );
    expect(buildEsvPassageUrl('Psalm 23/24?x#y')).toBe(
      'https://www.esv.org/Psalm+23%2F24%3Fx%23y/'
    );
  });
});

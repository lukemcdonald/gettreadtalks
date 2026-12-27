import type { Clip } from './types';

import { getClipsBesideFeatured } from './utils';

describe('getClipsBesideFeatured', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((id) => ({
    _id: id as Clip['_id'],
  }));

  it.each([
    { clips: [a], expected: [] },
    { clips: [a, b, c], expected: [b, c] },
  ])(
    'leaves out the featured clip from $clips.length clips',
    ({ clips, expected }) => {
      expect(getClipsBesideFeatured(clips, a)).toEqual(expected);
    }
  );
});

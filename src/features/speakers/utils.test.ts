import type { Speaker } from '@/features/speakers/types';

import { groupSpeakersByFeatured, groupSpeakersByLastName } from './utils';

describe('groupSpeakersByLastName', () => {
  it('groups speakers by last-name letter', () => {
    const speakers = [
      { lastName: 'Adams' },
      { lastName: 'White' },
    ] as Speaker[];
    const groups = groupSpeakersByLastName(speakers);

    expect(groups.map((group) => group.letter)).toEqual(['A', 'W']);
    expect(groups.map((group) => group.items)).toEqual([
      [{ lastName: 'Adams' }],
      [{ lastName: 'White' }],
    ]);
  });
});

describe('groupSpeakersByFeatured', () => {
  it.each([
    {
      expected: [
        { lastNames: ['Owen', 'White'], letter: 'Featured' },
        { lastNames: ['Adams'], letter: 'A' },
      ],
      featured: ['White', 'Owen'],
      name: 'puts featured speakers first and lists nobody twice',
    },
    {
      expected: [
        { lastNames: ['Adams'], letter: 'A' },
        { lastNames: ['Owen'], letter: 'O' },
        { lastNames: ['White'], letter: 'W' },
      ],
      featured: [],
      name: 'keeps A to Z when nobody is featured',
    },
  ])('$name', ({ expected, featured }) => {
    const speakers = ['White', 'Adams', 'Owen'].map((lastName) => ({
      featured: featured.includes(lastName),
      lastName,
    })) as Speaker[];
    const groups = groupSpeakersByFeatured(speakers);

    expect(
      groups.map(({ items, letter }) => ({
        lastNames: items.map((speaker) => speaker.lastName),
        letter,
      }))
    ).toEqual(expected);
  });
});

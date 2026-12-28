import { getContentComparator, getSpeakerComparator } from './sort';

describe('featured sort', () => {
  it('puts featured content first, then the newest', () => {
    const items = [
      { publishedAt: 1, title: 'Old' },
      { publishedAt: 3, title: 'New' },
      { featured: true, publishedAt: 2, title: 'Featured' },
    ];

    expect(
      items.toSorted(getContentComparator('featured')).map(({ title }) => title)
    ).toEqual(['Featured', 'New', 'Old']);
  });

  it('puts featured speakers first, then by last name', () => {
    const speakers = [
      { lastName: 'Owen' },
      { featured: false, lastName: 'Bunyan' },
      { featured: true, lastName: 'Spurgeon' },
    ];

    expect(
      speakers
        .toSorted(getSpeakerComparator('featured'))
        .map(({ lastName }) => lastName)
    ).toEqual(['Spurgeon', 'Bunyan', 'Owen']);
  });
});

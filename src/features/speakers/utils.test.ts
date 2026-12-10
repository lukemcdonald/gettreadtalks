import type { Speaker } from '@/features/speakers/types';

import { describe, expect, it } from '@/test';

import { getSpeakerMatch, groupSpeakersByLastName } from './utils';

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

describe('getSpeakerMatch', () => {
  const speakers = [
    { _id: 'a', firstName: 'John', lastName: 'Smith' },
    { _id: 'b', firstName: 'José', lastName: 'García' },
    { _id: 'c', firstName: 'Mary', lastName: 'Jones' },
  ];

  it('matches one speaker by full name, ignoring a leading title', () => {
    expect(getSpeakerMatch(speakers, 'Pastor John Smith')).toEqual({
      name: 'Pastor John Smith',
      speaker: speakers[0],
    });
  });

  it('ignores case, accents, and punctuation', () => {
    expect(getSpeakerMatch(speakers, 'jose garcia')?.speaker).toBe(speakers[1]);
    expect(
      getSpeakerMatch([{ ...speakers[1], firstName: 'jose' }], 'José García.')
        ?.speaker
    ).toBeDefined();
  });

  it('keeps word boundaries across hyphens and drops Sister', () => {
    const hyphenated = [
      { _id: 'd', firstName: 'Mary-Jane', lastName: 'Watson' },
    ];

    expect(getSpeakerMatch(hyphenated, 'Mary Jane Watson')?.speaker).toBe(
      hyphenated[0]
    );
    expect(getSpeakerMatch(speakers, 'Sister Mary Jones')?.speaker).toBe(
      speakers[2]
    );
  });

  it('keeps the name without a speaker when several share it', () => {
    expect(
      getSpeakerMatch(
        [...speakers, { _id: 'd', firstName: 'John', lastName: 'Smith' }],
        'John Smith'
      )
    ).toEqual({ name: 'John Smith' });
  });

  it('keeps the name without a speaker when none match', () => {
    expect(getSpeakerMatch(speakers, 'Jane Doe')).toEqual({ name: 'Jane Doe' });
    expect(getSpeakerMatch(speakers, 'John')).toEqual({ name: 'John' });
  });

  it('returns nothing for an empty name', () => {
    expect(getSpeakerMatch(speakers, '   ')).toBeNull();
    expect(getSpeakerMatch(speakers, undefined)).toBeNull();
  });
});

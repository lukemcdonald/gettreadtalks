import {
  buildSharePropsForSpeaker,
  buildSharePropsForMedia,
  buildSharePropsForCounted,
} from './share-image';

const speaker = {
  firstName: 'Voddie',
  lastName: 'Baucham',
  ministry: 'Founders Ministries',
  role: 'Pastor',
};

describe('buildSharePropsForMedia', () => {
  it('uses the talk title and a speaker byline', () => {
    expect(
      buildSharePropsForMedia({
        speaker,
        title: 'Does the Bible Permit A Woman to Preach?',
      })
    ).toEqual({
      speaker: {
        detail: 'Founders Ministries',
        imageUrl: '/images/speakers/voddie-baucham.jpg',
        name: 'Voddie Baucham',
      },
      title: 'Does the Bible Permit A Woman to Preach?',
    });
  });

  it('omits the avatar when the speaker has no photo', () => {
    expect(
      buildSharePropsForMedia({
        speaker: {
          firstName: 'Eric',
          lastName: 'Alexander',
        },
        title: 'A Talk',
      }).speaker?.imageUrl
    ).toBeUndefined();
  });

  it('uses role when ministry is missing', () => {
    expect(
      buildSharePropsForMedia({
        speaker: { ...speaker, ministry: undefined },
        title: 'A Talk',
      }).speaker?.detail
    ).toBe('Pastor');
  });

  it('omits speaker fields when there is no speaker', () => {
    expect(buildSharePropsForMedia({ title: 'A Talk' })).toEqual({
      speaker: undefined,
      title: 'A Talk',
    });
  });
});

describe('buildSharePropsForSpeaker', () => {
  it('uses the name as the title', () => {
    expect(
      buildSharePropsForSpeaker({
        firstName: 'Alistair',
        lastName: 'Begg',
        ministry: 'Truth For Life',
        role: 'Pastor',
      })
    ).toEqual({
      speaker: {
        detail: 'Truth For Life',
        imageUrl: '/images/speakers/alistair-begg.jpg',
        name: 'Alistair Begg',
      },
      speakerPlacement: 'title',
      title: 'Alistair Begg',
    });
  });
});

describe('buildSharePropsForCounted', () => {
  it('uses the topic title and pluralized talk count', () => {
    expect(
      buildSharePropsForCounted({
        talkCount: 6,
        title: 'Anxiety',
      })
    ).toEqual({
      subtitle: '6 talks',
      title: 'Anxiety',
    });
  });

  it('uses the singular form for one talk', () => {
    expect(
      buildSharePropsForCounted({
        talkCount: 1,
        title: 'Grace',
      }).subtitle
    ).toBe('1 talk');
  });
});

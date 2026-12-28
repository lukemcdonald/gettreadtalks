import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { Talk, TalkWithTopicIds } from '@/features/talks/types';

import {
  getTalkFormValues,
  getTalkMainAction,
  getUrlChangeForTalk,
} from './talk-editor-utils';

const speakerId = 'speakers:jones' as Talk['speakerId'];
const otherSpeakerId = 'speakers:piper' as Talk['speakerId'];

function talkWithTopics(
  overrides: Partial<TalkWithTopicIds> = {}
): TalkWithTopicIds {
  return {
    _creationTime: 0,
    _id: 'talks:the-cross' as TalkWithTopicIds['_id'],
    slug: 'the-cross',
    speakerId,
    status: 'published',
    title: 'The Cross',
    topicIds: [],
    ...overrides,
  } as TalkWithTopicIds;
}

function formData(overrides: Partial<TalkFormData> = {}): TalkFormData {
  return {
    featured: false,
    format: '',
    mediaUrl: 'https://example.com/talk',
    slug: 'the-cross',
    speakerId,
    title: 'The Cross',
    topicIds: [],
    ...overrides,
  };
}

describe('getTalkFormValues', () => {
  it('omits collection order when the talk has no collection', () => {
    const talk = talkWithTopics({ collectionOrder: 3, mediaUrl: '' });

    expect(getTalkFormValues(talk)).toEqual({
      collectionId: undefined,
      collectionOrder: undefined,
      featured: false,
      format: '',
      mediaUrl: '',
      publishedAt: '',
      scripture: '',
      slug: 'the-cross',
      speakerId,
      title: 'The Cross',
      topicIds: [],
    });
  });

  it('keeps collection order', () => {
    const talk = talkWithTopics({
      collectionId: 'collections:romans' as Talk['collectionId'],
      collectionOrder: 3,
    });

    expect(getTalkFormValues(talk).collectionOrder).toBe(3);
  });

  it('formats publishedAt as a UTC calendar date', () => {
    expect(
      getTalkFormValues(
        talkWithTopics({
          publishedAt: Date.UTC(2020, 0, 15),
        })
      ).publishedAt
    ).toBe('2020-01-15');
  });
});

describe('getUrlChangeForTalk', () => {
  it('returns null when the talk is not published', () => {
    expect(
      getUrlChangeForTalk(talkWithTopics({ status: 'draft' }), formData())
    ).toBeNull();
  });

  it('returns null when slug and speaker stay the same', () => {
    expect(getUrlChangeForTalk(talkWithTopics(), formData())).toBeNull();
  });

  it('returns null when an empty or equivalent slug keeps the existing talk slug', () => {
    expect(
      getUrlChangeForTalk(talkWithTopics(), formData({ slug: '' }))
    ).toBeNull();
    expect(
      getUrlChangeForTalk(talkWithTopics(), formData({ slug: 'The Cross!' }))
    ).toBeNull();
  });

  it('builds the title url when a custom slug is emptied', () => {
    expect(
      getUrlChangeForTalk(
        talkWithTopics({ slug: 'galatians-6' }),
        formData({ slug: '' })
      )
    ).toEqual({
      newUrl: '/talks/<speaker>/the-cross',
      oldUrl: '/talks/<speaker>/galatians-6',
    });
  });

  it('builds urls when the slug changes', () => {
    expect(
      getUrlChangeForTalk(
        talkWithTopics(),
        formData({ slug: 'No Condemnation' })
      )
    ).toEqual({
      newUrl: '/talks/<speaker>/no-condemnation',
      oldUrl: '/talks/<speaker>/the-cross',
    });
  });

  it('uses a new-speaker placeholder when the speaker changes', () => {
    expect(
      getUrlChangeForTalk(
        talkWithTopics(),
        formData({ speakerId: otherSpeakerId })
      )
    ).toEqual({
      newUrl: '/talks/<new-speaker>/the-cross',
      oldUrl: '/talks/<speaker>/the-cross',
    });
  });
});

describe('getTalkMainAction', () => {
  it('publishes a draft and saves a published talk', () => {
    expect(getTalkMainAction('draft')).toBe('publish');
    expect(getTalkMainAction('published')).toBe('save');
  });
});

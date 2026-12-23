import type { TalkFormData } from './talk-form';

import { describe, expect, it } from '@/test';

import {
  getTalkCreateFormValues,
  talkFormSchema,
  toCreateTalkInput,
} from './talk-form';

const talkFields = {
  mediaUrl: 'https://example.com/talk',
  speakerId: 'speakers:example',
  title: 'A Talk',
};

function parsePublishDate(publishedAt?: string) {
  return talkFormSchema.pick({ publishedAt: true }).safeParse({
    publishedAt,
  });
}

describe('talkFormSchema publishedAt', () => {
  it('accepts an empty or past publish date', () => {
    expect(parsePublishDate().success).toBe(true);
    expect(parsePublishDate('').success).toBe(true);
    expect(parsePublishDate('2020-01-15').success).toBe(true);
  });

  it('rejects a malformed or overflow publish date', () => {
    expect(parsePublishDate('2020-1-15').success).toBe(false);
    expect(parsePublishDate('2024-02-30').success).toBe(false);
  });

  it('rejects a future publish date', () => {
    expect(parsePublishDate('2099-01-01')).toMatchObject({
      error: {
        issues: [{ message: 'Publish date cannot be in the future' }],
      },
      success: false,
    });
  });
});

describe('talkFormSchema format', () => {
  it('accepts a format and keeps it on the parsed form', () => {
    expect(
      talkFormSchema.safeParse({ ...talkFields, format: 'debate' })
    ).toMatchObject({ data: { format: 'debate' }, success: true });
  });

  it('accepts an empty format', () => {
    expect(
      talkFormSchema.safeParse({ ...talkFields, format: '' })
    ).toMatchObject({ data: { format: '' }, success: true });
  });

  it('rejects an invalid format', () => {
    const result = talkFormSchema.safeParse({
      ...talkFields,
      format: 'homily',
    });

    expect(result.success).toBe(false);
  });
});

function createTalkInput(format: TalkFormData['format']) {
  return toCreateTalkInput({
    featured: false,
    format,
    mediaUrl: talkFields.mediaUrl,
    publishedAt: '',
    speakerId: talkFields.speakerId as TalkFormData['speakerId'],
    title: talkFields.title,
    topicIds: [],
  });
}

describe('talk create format', () => {
  it('starts with no format so a suggested format can fill it', () => {
    expect(getTalkCreateFormValues().format).toBe('');
  });

  it('omits an empty format', () => {
    expect(createTalkInput('')).not.toHaveProperty('format');
  });
});

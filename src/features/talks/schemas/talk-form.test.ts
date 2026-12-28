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
  it('accepts an empty format', () => {
    expect(
      talkFormSchema.safeParse({ ...talkFields, format: '' })
    ).toMatchObject({ data: { format: '' }, success: true });
  });
});

describe('toCreateTalkInput', () => {
  it('omits the empty format a new talk starts with', () => {
    expect(toCreateTalkInput(getTalkCreateFormValues())).not.toHaveProperty(
      'format'
    );
  });
});

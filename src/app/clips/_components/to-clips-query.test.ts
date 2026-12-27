import { toClipsQuery } from './to-clips-query';

describe('toClipsQuery', () => {
  it.each([
    ['one speaker', 'john-piper', ['john-piper']],
    [
      'several speakers',
      'john-piper,paul-washer',
      ['john-piper', 'paul-washer'],
    ],
    ['no speakers', undefined, undefined],
  ])('filters by %s', (_name, speakers, expected) => {
    expect(toClipsQuery({ speakers }).speakerSlugs).toEqual(expected);
  });
});

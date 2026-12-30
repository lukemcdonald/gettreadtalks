import { updateCollectionSchema } from './collection-form';

describe('updateCollectionSchema', () => {
  it('refuses a blank slug on the slug field', () => {
    const result = updateCollectionSchema.safeParse({
      slug: '  ',
      title: 'Grace',
      url: '',
    });

    expect(result.error?.issues).toMatchObject([{ path: ['slug'] }]);
  });
});

import { api } from '../../_generated/api';
import { createConvexTest, insertAffiliateLink } from '../../test.setup';

describe('listFeaturedAffiliateLinks', () => {
  it('returns only the links marked featured', async () => {
    const t = createConvexTest();
    await t.run(async (ctx) => {
      await insertAffiliateLink(ctx, { featured: true, slug: 'featured' });
      await insertAffiliateLink(ctx, { featured: false, slug: 'not-featured' });
      await insertAffiliateLink(ctx, { slug: 'unset' });
    });

    const links = await t.query(
      api.affiliateLinks.listFeaturedAffiliateLinks,
      {}
    );

    expect(links.map((link) => link.slug)).toEqual(['featured']);
  });
});

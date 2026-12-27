import { api } from '../../_generated/api';
import {
  createConvexTest,
  insertSpeaker,
  insertTalk,
  insertTalkOnTopic,
  insertTopic,
  seedVisibilityCatalog,
  visibilitySlugs,
} from '../../test.setup';

describe('listTopicSlugs', () => {
  it('omits topics with no published talks', async () => {
    const t = createConvexTest();
    await seedVisibilityCatalog(t);

    const topics = await t.query(api.topics.listTopicSlugs, {});
    const slugs = topics.map((topic) => topic.slug);

    expect(slugs).toEqual([visibilitySlugs.publishedTopic]);
    expect(slugs).not.toContain(visibilitySlugs.emptyTopic);
    expect(slugs).not.toContain(visibilitySlugs.unpublishedOnlyTopic);
  });
});

describe('getTopicBySlug search', () => {
  it('finds every matching talk in the topic past the site-wide search cap', async () => {
    const t = createConvexTest();
    await t.run(async (ctx) => {
      const speakerId = await insertSpeaker(ctx);
      const topicId = await insertTopic(ctx, { slug: 'hope', title: 'Hope' });

      await Promise.all(
        Array.from({ length: 120 }, (_, index) =>
          insertTalk(ctx, { slug: `grace-${index}`, speakerId })
        )
      );
      const topicTalkIds = await Promise.all([
        insertTalk(ctx, { slug: 'grace-in-hope', speakerId }),
        insertTalk(ctx, { slug: 'more-grace-in-hope', speakerId }),
        insertTalk(ctx, { slug: 'other', speakerId, title: 'Other' }),
      ]);
      await Promise.all(
        topicTalkIds.map((talkId) =>
          insertTalkOnTopic(ctx, { talkId, topicId })
        )
      );
    });

    const result = await t.query(api.topics.getTopicBySlug, {
      paginationOpts: { cursor: null, numItems: 10 },
      search: 'grace',
      slug: 'hope',
    });

    expect(result?.page.map((talk) => talk.slug).toSorted()).toEqual([
      'grace-in-hope',
      'more-grace-in-hope',
    ]);
    expect(result?.totalTalks).toBe(2);

    const bySpeaker = await t.query(api.topics.getTopicBySlug, {
      paginationOpts: { cursor: null, numItems: 10 },
      search: 'bunyan',
      slug: 'hope',
    });

    expect(bySpeaker?.totalTalks).toBe(3);

    const withPunctuation = await t.query(api.topics.getTopicBySlug, {
      paginationOpts: { cursor: null, numItems: 10 },
      search: 'Grace!',
      slug: 'hope',
    });

    expect(withPunctuation?.totalTalks).toBe(2);
  });
});

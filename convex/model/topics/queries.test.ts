import { api } from '../../_generated/api';
import {
  createConvexTest,
  insertSpeaker,
  insertTalk,
  insertTalkOnTopic,
  insertTopic,
  seedVisibilityCatalog,
  signInAs,
  visibilitySlugs,
} from '../../test.setup';

describe('listTopicSlugs', () => {
  it('omits topics with no published talks', async () => {
    const t = createConvexTest();
    await seedVisibilityCatalog(t);

    const topics = await t.query(api.topics.listTopicSlugs, {});
    const slugs = topics.map((topic) => topic.slug);

    expect(slugs).toEqual([visibilitySlugs.publishedTopic]);
  });
});

describe('listTopicsWithTalks', () => {
  it('skips an unpublished topic that sorts first when it applies the limit', async () => {
    const t = createConvexTest();
    await t.run(async (ctx) => {
      await insertTopic(ctx, { slug: 'adoption', title: 'Adoption' });
      const topicId = await insertTopic(ctx, { slug: 'hope', title: 'Hope' });

      await insertTalkOnTopic(ctx, {
        talkId: await insertTalk(ctx, {}),
        topicId,
      });
    });

    const topics = await t.query(api.topics.listTopicsWithTalks, { limit: 1 });

    expect(topics.map(({ topic }) => topic.slug)).toEqual(['hope']);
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

describe('listAllTopics', () => {
  it('pages search matches, and lists every topic without a search', async () => {
    const t = createConvexTest();
    const { asUser: asAdmin } = await signInAs(t, {
      email: 'admin@example.test',
      role: 'admin',
    });
    await t.run(async (ctx) => {
      await insertTopic(ctx, { slug: 'grace-a', title: 'Grace A' });
      await insertTopic(ctx, { slug: 'grace-b', title: 'Grace B' });
      await insertTopic(ctx, { slug: 'hope', title: 'Hope' });
    });
    const listTitles = async (cursor: string | null, search?: string) => {
      const { continueCursor, page } = await asAdmin.query(
        api.topics.listAllTopics,
        { paginationOpts: { cursor, numItems: search ? 1 : 10 }, search }
      );

      return { continueCursor, titles: page.map(({ topic }) => topic.title) };
    };

    const first = await listTitles(null, 'grace');
    const second = await listTitles(first.continueCursor, 'grace');
    const all = await listTitles(null);

    expect(first.titles).toHaveLength(1);
    expect([...first.titles, ...second.titles].toSorted()).toEqual([
      'Grace A',
      'Grace B',
    ]);
    expect(all.titles).toEqual(['Grace A', 'Grace B', 'Hope']);
  });
});

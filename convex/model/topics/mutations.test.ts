import { api } from '../../_generated/api';
import { ErrorCodes } from '../../lib/errors';
import {
  createConvexTest,
  insertTalk,
  insertTalkOnTopic,
  insertTopic,
  signInAs,
} from '../../test.setup';

describe('destroyTopic', () => {
  it('refuses a topic that has several talks', async () => {
    const t = createConvexTest();
    const { asUser: asAdmin } = await signInAs(t, {
      email: 'admin@example.test',
      role: 'admin',
    });
    const id = await t.run(async (ctx) => {
      const topicId = await insertTopic(ctx);
      const firstTalkId = await insertTalk(ctx, { slug: 'first' });
      const secondTalkId = await insertTalk(ctx, { slug: 'second' });
      await insertTalkOnTopic(ctx, { talkId: firstTalkId, topicId });
      await insertTalkOnTopic(ctx, { talkId: secondTalkId, topicId });

      return topicId;
    });

    await expect(
      asAdmin.mutation(api.topics.destroyTopic, { id })
    ).rejects.toMatchObject({
      data: {
        errorCode: ErrorCodes.VALIDATION_FAILED,
        message: 'Cannot delete topic: topic has associated talks',
      },
    });
    expect(
      await t.run(async (ctx) => await ctx.db.get('topics', id))
    ).not.toBeNull();
  });
});

describe('updateTopic', () => {
  it('numbers a taken slug, and keeps its own slug on the next save', async () => {
    const t = createConvexTest();
    const { asUser: asAdmin } = await signInAs(t, {
      email: 'admin@example.test',
      role: 'admin',
    });
    const id = await t.run(async (ctx) => {
      await insertTopic(ctx, { slug: 'hope' });
      await insertTopic(ctx, { slug: 'hope-2' });

      return await insertTopic(ctx, { description: 'Old.', slug: 'other' });
    });
    const loadTopic = async () =>
      await t.run(async (ctx) => await ctx.db.get('topics', id));

    await asAdmin.mutation(api.topics.updateTopic, { id, title: 'Hope' });
    expect(await loadTopic()).toMatchObject({
      description: 'Old.',
      slug: 'hope-3',
    });

    await asAdmin.mutation(api.topics.updateTopic, {
      description: '',
      id,
      title: 'Hope',
    });
    const topic = await loadTopic();

    expect(topic?.slug).toBe('hope-3');
    expect(topic?.description).toBeUndefined();
  });

  it('keeps its numbered slug when the plain one is free again', async () => {
    const t = createConvexTest();
    const { asUser: asAdmin } = await signInAs(t, {
      email: 'admin@example.test',
      role: 'admin',
    });
    const id = await t.run(
      async (ctx) => await insertTopic(ctx, { slug: 'grace-2' })
    );

    await asAdmin.mutation(api.topics.updateTopic, {
      description: 'New.',
      id,
      title: 'Grace',
    });
    const topic = await t.run(async (ctx) => await ctx.db.get('topics', id));

    expect(topic).toMatchObject({ description: 'New.', slug: 'grace-2' });
  });

  it('refuses a title that gives no address', async () => {
    const t = createConvexTest();
    const { asUser: asAdmin } = await signInAs(t, {
      email: 'admin@example.test',
      role: 'admin',
    });
    const id = await t.run(async (ctx) => await insertTopic(ctx));

    await expect(
      asAdmin.mutation(api.topics.updateTopic, { id, title: '恩典' })
    ).rejects.toMatchObject({
      data: { errorCode: ErrorCodes.VALIDATION_FAILED, field: 'title' },
    });
  });
});

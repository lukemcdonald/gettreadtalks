import { describe, expect, it } from 'vitest';

import { api } from '../../_generated/api';
import { ErrorCodes } from '../../lib/errors';
import { createConvexTest, signInAs } from '../../test.setup';
import { insertTalk } from '../talks/test.factory';
import { insertTalkOnTopic, insertTopic } from './test.factory';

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

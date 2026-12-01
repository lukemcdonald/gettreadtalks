import { describe, expect, it } from 'vitest';

import { api, internal } from '../../../_generated/api';
import { createConvexTest, signInAs } from '../../../test.setup';
import { insertSpeaker } from '../../speakers/test.factory';
import { insertTalk } from '../test.factory';

describe('backfillTalkHasTranscript', () => {
  it('flags talks whose transcript predates the flag so they leave the missing list', async () => {
    const t = createConvexTest();
    const ids = await t.run(async (ctx) => {
      const speakerId = await insertSpeaker(ctx, {
        firstName: 'John',
        lastName: 'Owen',
        slug: 'john-owen',
      });
      const withTranscript = await insertTalk(ctx, {
        slug: 'with-transcript',
        speakerId,
        title: 'With Transcript',
      });
      const without = await insertTalk(ctx, {
        slug: 'without-transcript',
        speakerId,
        title: 'Without Transcript',
      });
      // Legacy row written before talks carried hasTranscript.
      await ctx.db.insert('talkTranscripts', {
        source: 'manual',
        status: 'done',
        talkId: withTranscript,
        text: 'A transcript',
      });

      return { without, withTranscript };
    });

    const result = await t.mutation(
      internal.talks.backfillTalkHasTranscript,
      {}
    );
    const { asUser: asAdmin } = await signInAs(t, {
      email: 'admin@example.test',
      name: 'Admin',
      role: 'admin',
    });
    const missing = await asAdmin.query(
      api.talks.listTalksWithoutTranscript,
      {}
    );

    expect(result).toMatchObject({ isDone: true, updated: 1 });
    expect(missing.map((talk) => talk._id)).toEqual([ids.without]);
  });
});

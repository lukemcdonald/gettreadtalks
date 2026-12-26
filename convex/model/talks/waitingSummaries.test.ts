import { describe, expect, it } from 'vitest';

import { internal } from '../../_generated/api';
import { createConvexTest } from '../../test.setup';
import { insertSpeaker } from '../speakers/test.factory';
import { insertTalk } from './test.factory';
import { TALK_DRAFT_PENDING } from './validators';

const FAILURE = 'Summary service returned an error.';

async function seedTalks() {
  const t = createConvexTest();
  const talkIds = await t.run(async (ctx) => {
    const speakerId = await insertSpeaker(ctx, {
      firstName: 'John',
      lastName: 'Owen',
      slug: 'john-owen',
    });
    const insert = async (talk: { draftSummary: string; summary?: string }) =>
      await insertTalk(ctx, { ...talk, speakerId });

    return {
      both: await insert({ draftSummary: 'Newer.', summary: 'Saved.' }),
      failed: await insert({ draftSummary: FAILURE }),
      pending: await insert({ draftSummary: TALK_DRAFT_PENDING }),
      unnamed: await insert({ draftSummary: 'Not named.' }),
      waiting: await insert({ draftSummary: 'Waiting.' }),
    };
  });

  async function loadSummaries() {
    const talks = await t.run(
      async (ctx) => await ctx.db.query('talks').collect()
    );

    return talks.map(({ draftSummary, summary }) => [draftSummary, summary]);
  }

  return { loadSummaries, t, talkIds };
}

const UNTOUCHED = [
  ['Newer.', 'Saved.'],
  [FAILURE, undefined],
  [TALK_DRAFT_PENDING, undefined],
  ['Not named.', undefined],
];

describe('saveWaitingSummaries', () => {
  it('lists waiting summaries without changing any talk', async () => {
    const { loadSummaries, t, talkIds } = await seedTalks();
    const waiting = await t.mutation(internal.talks.saveWaitingSummaries, {});

    expect(waiting).toHaveLength(3);
    expect(waiting).toMatchObject([
      {
        hasSavedSummary: true,
        talkId: talkIds.both,
        waitingSummary: 'Newer.',
      },
      { hasSavedSummary: false, talkId: talkIds.unnamed },
      { hasSavedSummary: false, talkId: talkIds.waiting },
    ]);
    expect(await loadSummaries()).toEqual([
      ...UNTOUCHED,
      ['Waiting.', undefined],
    ]);
  });

  it('saves only named talks that wait and have no saved summary', async () => {
    const { loadSummaries, t, talkIds } = await seedTalks();
    const { both, failed, pending, waiting } = talkIds;

    await t.mutation(internal.talks.saveWaitingSummaries, {
      talkIds: [both, failed, pending, waiting],
    });

    expect(await loadSummaries()).toEqual([
      ...UNTOUCHED,
      [undefined, 'Waiting.'],
    ]);
    expect(
      await t.mutation(internal.talks.saveWaitingSummaries, {})
    ).toMatchObject([{ talkId: both }, { talkId: talkIds.unnamed }]);
  });
});

import { HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { api, internal } from '../../_generated/api';
import {
  serveAiGateway,
  serveMediaIdApi,
  serveTranscriptsApi,
} from '../../test.msw';
import {
  createConvexTest,
  holdScheduledFunctions,
  signInAs,
} from '../../test.setup';
import { insertSpeaker } from '../speakers/test.factory';
import { fetchMediaId } from './mediaId';
import { insertTalk } from './test.factory';

type ConvexTest = ReturnType<typeof createConvexTest>;

const SHORT_URL = 'https://youtu.be/HJRECCqWQTE';
const LONG_URL = 'https://www.youtube.com/watch?v=HJRECCqWQTE';
const MEDIA_ID = 'youtube:HJRECCqWQTE';
const OTHER_URL = 'https://vimeo.com/76979871';
const OTHER_ID = 'vimeo:76979871';

async function seedTalks(
  t: ConvexTest,
  talks: { mediaId?: string; mediaUrl: string; title?: string }[]
) {
  return await t.run(async (ctx) => {
    const speakerId = await insertSpeaker(ctx, { slug: 'john-owen' });

    return await Promise.all(
      talks.map((talk, index) =>
        insertTalk(ctx, { slug: `talk-${index}`, speakerId, ...talk })
      )
    );
  });
}

async function loadMediaIds(t: ConvexTest) {
  const talks = await t.run(
    async (ctx) => await ctx.db.query('talks').collect()
  );

  return talks.map((talk) => talk.mediaId);
}

describe('fetchMediaId', () => {
  it('posts the link with a bearer token and returns its ID', async () => {
    const requests = serveMediaIdApi({ [SHORT_URL]: MEDIA_ID });

    await expect(fetchMediaId(SHORT_URL)).resolves.toBe(MEDIA_ID);
    expect(requests[0]?.body).toEqual({ url: SHORT_URL });
    expect(requests[0]?.headers.get('authorization')).toBe(
      'Bearer test-transcripts-token'
    );
  });

  it.each([
    {
      name: 'an error status',
      respond: () => new Response(null, { status: 500 }),
    },
    { name: 'a network error', respond: () => HttpResponse.error() },
    { name: 'a reply that is not JSON', respond: () => new Response('<html>') },
    { name: 'a reply without an ID', respond: () => HttpResponse.json({}) },
  ])('returns null after $name', async ({ respond }) => {
    serveMediaIdApi({}, respond);

    await expect(fetchMediaId(SHORT_URL)).resolves.toBeNull();
  });

  it('sends nothing without a token', async () => {
    vi.stubEnv('TRANSCRIPTS_API_TOKEN', '');
    const requests = serveMediaIdApi({ [SHORT_URL]: MEDIA_ID });

    await expect(fetchMediaId(SHORT_URL)).resolves.toBeNull();
    expect(requests).toEqual([]);
    vi.unstubAllEnvs();
  });
});

describe('talk media ID', () => {
  holdScheduledFunctions();

  it('follows the link of a talk made and edited on the site', async () => {
    serveMediaIdApi({ [OTHER_URL]: OTHER_ID, [SHORT_URL]: MEDIA_ID });
    serveTranscriptsApi(() =>
      HttpResponse.json({ code: 'NO_TRANSCRIPT' }, { status: 404 })
    );
    serveAiGateway({});
    const t = createConvexTest();
    const { asUser: asAdmin } = await signInAs(t, {
      email: 'admin@example.test',
      role: 'admin',
    });

    const talkId = await asAdmin.mutation(api.talks.createTalk, {
      mediaUrl: SHORT_URL,
    });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await loadMediaIds(t)).toEqual([MEDIA_ID]);

    await asAdmin.mutation(api.talks.updateTalk, {
      mediaUrl: OTHER_URL,
      talkId,
    });
    expect(await loadMediaIds(t)).toEqual([undefined]);

    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await loadMediaIds(t)).toEqual([OTHER_ID]);
  });

  it('drops an ID looked up for a link the talk no longer has', async () => {
    const t = createConvexTest();
    const talkIds = await seedTalks(t, [{ mediaUrl: OTHER_URL }]);

    await Promise.all(
      talkIds.map((talkId) =>
        t.mutation(internal.talks.saveTalkMediaId, {
          mediaId: MEDIA_ID,
          mediaUrl: SHORT_URL,
          talkId,
        })
      )
    );

    expect(await loadMediaIds(t)).toEqual([undefined]);
  });

  it('backfills every page and leaves a failed lookup for the next run', async () => {
    const urls = Array.from(
      { length: 60 },
      (_, index) => `https://vimeo.com/${index + 1}`
    );
    const requests = serveMediaIdApi(
      Object.fromEntries(urls.map((url, index) => [url, `vimeo:${index + 1}`]))
    );
    const t = createConvexTest();
    await seedTalks(t, [
      { mediaId: MEDIA_ID, mediaUrl: SHORT_URL },
      { mediaUrl: 'https://down.example/video' },
      ...urls.map((mediaUrl) => ({ mediaUrl })),
    ]);

    await t.action(internal.talks.backfillTalkMediaIds, {});
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    expect(await loadMediaIds(t)).toEqual([
      MEDIA_ID,
      undefined,
      ...urls.map((_, index) => `vimeo:${index + 1}`),
    ]);
    expect(requests).toHaveLength(61);
  });

  it('lists only the talks that share an ID', async () => {
    const t = createConvexTest();
    await seedTalks(t, [
      { mediaId: MEDIA_ID, mediaUrl: SHORT_URL, title: 'First' },
      { mediaId: MEDIA_ID, mediaUrl: LONG_URL, title: 'Second' },
      { mediaId: OTHER_ID, mediaUrl: OTHER_URL },
      { mediaUrl: 'https://church.example/1' },
      { mediaUrl: 'https://church.example/2' },
    ]);

    expect(await t.query(internal.talks.listRepeatTalks, {})).toMatchObject([
      { mediaId: MEDIA_ID, talks: [{ title: 'First' }, { title: 'Second' }] },
    ]);
  });
});

describe('fetchRepeatTalk', () => {
  async function seedRepeats(
    talks: Parameters<typeof seedTalks>[1],
    role: 'admin' | 'user' = 'admin'
  ) {
    const t = createConvexTest();
    const talkIds = await seedTalks(t, talks);
    const { asUser } = await signInAs(t, {
      email: `${role}@example.test`,
      role,
    });

    return { asUser, talkIds };
  }

  it('finds the talk saved with another link to the same video', async () => {
    serveMediaIdApi({ [SHORT_URL]: MEDIA_ID });
    const { asUser, talkIds } = await seedRepeats([
      { mediaId: OTHER_ID, mediaUrl: OTHER_URL },
      { mediaId: MEDIA_ID, mediaUrl: LONG_URL, title: 'The Risk of Love' },
    ]);

    expect(
      await asUser.action(api.talks.fetchRepeatTalk, { mediaUrl: SHORT_URL })
    ).toMatchObject({ _id: talkIds[1], title: 'The Risk of Love' });
  });

  it('finds the same link without a media ID lookup', async () => {
    const requests = serveMediaIdApi();
    const { asUser, talkIds } = await seedRepeats([{ mediaUrl: OTHER_URL }]);

    expect(
      await asUser.action(api.talks.fetchRepeatTalk, {
        mediaUrl: ` ${OTHER_URL} `,
      })
    ).toMatchObject({ _id: talkIds[0] });
    expect(requests).toEqual([]);
  });

  it('finds another talk on a page that can hold several videos', async () => {
    const page = 'https://church.example/watch';
    serveMediaIdApi({ [`${page}#2`]: page });
    const { asUser, talkIds } = await seedRepeats([
      { mediaId: page, mediaUrl: `${page}#1` },
    ]);

    expect(
      await asUser.action(api.talks.fetchRepeatTalk, { mediaUrl: `${page}#2` })
    ).toMatchObject({ _id: talkIds[0] });
  });

  it('returns null when the lookup fails and no talk has the link', async () => {
    serveMediaIdApi();
    const { asUser } = await seedRepeats([
      { mediaId: MEDIA_ID, mediaUrl: LONG_URL },
    ]);

    expect(
      await asUser.action(api.talks.fetchRepeatTalk, { mediaUrl: SHORT_URL })
    ).toBeNull();
  });

  it.each([
    { lookups: 1, name: 'never the talk itself', others: 0 },
    { lookups: 0, name: 'the other talk with its link', others: 1 },
  ])('returns $name for a saved talk', async ({ lookups, others }) => {
    const requests = serveMediaIdApi({ [SHORT_URL]: MEDIA_ID });
    const { asUser, talkIds } = await seedRepeats(
      Array.from({ length: others + 1 }, () => ({
        mediaId: MEDIA_ID,
        mediaUrl: SHORT_URL,
      }))
    );

    const repeatTalk = await asUser.action(api.talks.fetchRepeatTalk, {
      mediaUrl: SHORT_URL,
      talkId: talkIds[0],
    });

    expect(repeatTalk?._id).toBe(talkIds[1]);
    expect(requests).toHaveLength(lookups);
  });

  it('refuses anyone but an admin before the lookup', async () => {
    const requests = serveMediaIdApi({ [SHORT_URL]: MEDIA_ID });
    const { asUser } = await seedRepeats([], 'user');

    await expect(
      asUser.action(api.talks.fetchRepeatTalk, { mediaUrl: SHORT_URL })
    ).rejects.toThrow('Admin access required');
    expect(requests).toEqual([]);
  });
});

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

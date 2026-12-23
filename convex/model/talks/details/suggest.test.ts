import type { AiGatewayReplies } from '../../../test.msw';

import { describe, expect, it, vi } from 'vitest';

import { api } from '../../../_generated/api';
import { serveAiGateway } from '../../../test.msw';
import { createConvexTest, signInAs } from '../../../test.setup';
import { insertSpeaker } from '../../speakers/test.factory';
import { insertTopic } from '../../topics/test.factory';
import { DETAILS_SUGGEST_MESSAGES } from '../detailsSuggest';
import { insertTalk, insertTalkTranscript } from '../test.factory';

function generateReturns(details: AiGatewayReplies['details']) {
  return serveAiGateway({ details });
}

async function seed({
  transcript = {},
  withTranscript = true,
}: {
  transcript?: { sourceDescription?: string; sourceTitle?: string };
  withTranscript?: boolean;
} = {}) {
  const t = createConvexTest();
  const { grace, prayer, talkId } = await t.run(async (ctx) => {
    const speakerId = await insertSpeaker(ctx, {
      firstName: 'John',
      lastName: 'Owen',
      slug: 'john-owen',
    });
    const id = await insertTalk(ctx, { speakerId });

    if (withTranscript) {
      await insertTalkTranscript(ctx, {
        source: 'manual',
        status: 'done',
        talkId: id,
        text: 'A sermon on grace and prayer from Romans 8.',
        ...transcript,
      });
    }

    return {
      grace: await insertTopic(ctx, { slug: 'grace', title: 'Grace' }),
      prayer: await insertTopic(ctx, { slug: 'prayer', title: 'Prayer' }),
      talkId: id,
    };
  });
  const { asUser: asAdmin } = await signInAs(t, {
    email: 'admin@example.test',
    name: 'Admin',
    role: 'admin',
  });

  async function loadSuggestions() {
    const talk = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    return talk?.detailSuggestions;
  }

  return { asAdmin, grace, loadSuggestions, prayer, t, talkId };
}

describe('suggestTalkDetails', () => {
  it('keeps only known topics and allowed formats', async () => {
    const { asAdmin, grace, loadSuggestions, prayer, talkId } = await seed();

    generateReturns({
      format: 'homily',
      scripture: ' Romans 8 ',
      speakerName: '',
      title: ' No Condemnation ',
      topics: ['grace', 'made-up', 'prayer'],
    });

    await expect(
      asAdmin.action(api.talks.suggestTalkDetails, { talkId })
    ).resolves.toMatchObject({ status: 'success' });
    const saved = await loadSuggestions();

    expect(saved?.format).toBeUndefined();
    expect(saved).toMatchObject({
      scripture: 'Romans 8',
      status: 'ready',
      title: 'No Condemnation',
      topicIds: [grace, prayer],
    });
  });

  it('suggests the video title over the generated title', async () => {
    const { asAdmin, loadSuggestions, t, talkId } = await seed({
      transcript: { sourceTitle: '  The Joy of the Lord  ' },
    });

    generateReturns({
      format: 'sermon',
      scripture: '',
      speakerName: '',
      title: 'Something Else',
      topics: [],
    });

    await asAdmin.action(api.talks.suggestTalkDetails, { talkId });

    const saved = await loadSuggestions();
    const talk = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    expect(saved?.title).toBe('The Joy of the Lord');
    expect(talk?.title).toBe('Grace Abounding');
  });

  it('falls back to the generated title when the video title is blank', async () => {
    const { asAdmin, loadSuggestions, talkId } = await seed({
      transcript: { sourceTitle: '   ' },
    });

    generateReturns({
      format: 'sermon',
      scripture: '',
      speakerName: '',
      title: 'Something Else',
      topics: [],
    });

    await asAdmin.action(api.talks.suggestTalkDetails, { talkId });

    const saved = await loadSuggestions();

    expect(saved?.title).toBe('Something Else');
  });

  it('sends the video description to the generator', async () => {
    const { asAdmin, talkId } = await seed({
      transcript: { sourceDescription: 'Text: Romans 8:28' },
    });
    const requests = generateReturns({
      format: '',
      scripture: '',
      speakerName: '',
      title: '',
      topics: [],
    });

    await asAdmin.action(api.talks.suggestTalkDetails, { talkId });

    expect(requests).toHaveLength(1);
    expect(JSON.stringify(requests[0]?.body)).toContain('Text: Romans 8:28');
  });

  it('keeps at most three topics', async () => {
    const { asAdmin, grace, loadSuggestions, prayer, t, talkId } = await seed();
    const [hope, faith] = await t.run(async (ctx) => [
      await insertTopic(ctx, { slug: 'hope', title: 'Hope' }),
      await insertTopic(ctx, { slug: 'faith', title: 'Faith' }),
    ]);

    generateReturns({
      format: 'sermon',
      scripture: '',
      speakerName: '',
      title: '',
      topics: ['grace', 'prayer', 'hope', 'faith'],
    });

    await asAdmin.action(api.talks.suggestTalkDetails, { talkId });

    const saved = await loadSuggestions();

    expect(saved?.topicIds).toEqual([grace, prayer, hope]);
    expect(saved?.topicIds).not.toContain(faith);
  });

  it('stores a plain failure when the generator errors', async () => {
    const { asAdmin, loadSuggestions, talkId } = await seed();

    generateReturns('error');

    await asAdmin.action(api.talks.suggestTalkDetails, { talkId });

    expect(await loadSuggestions()).toEqual({
      message: DETAILS_SUGGEST_MESSAGES.UPSTREAM_ERROR,
      status: 'failed',
    });
  });

  it('replaces earlier suggestions when run again', async () => {
    const { asAdmin, grace, loadSuggestions, talkId } = await seed();

    generateReturns({
      format: 'sermon',
      scripture: 'John 3',
      speakerName: '',
      title: 'First',
      topics: [],
    });
    await asAdmin.action(api.talks.suggestTalkDetails, { talkId });
    generateReturns({
      format: 'lecture',
      scripture: '',
      speakerName: '',
      title: 'Second',
      topics: ['grace'],
    });
    await asAdmin.action(api.talks.suggestTalkDetails, { talkId });

    const saved = await loadSuggestions();

    expect(saved).toMatchObject({
      format: 'lecture',
      status: 'ready',
      topicIds: [grace],
    });
    expect(saved?.scripture).toBeUndefined();
  });

  it('fails without a transcript and stores nothing', async () => {
    const { asAdmin, loadSuggestions, talkId } = await seed({
      withTranscript: false,
    });

    await expect(
      asAdmin.action(api.talks.suggestTalkDetails, { talkId })
    ).resolves.toEqual({
      message: DETAILS_SUGGEST_MESSAGES.NO_TRANSCRIPT,
      status: 'failed',
    });
    expect(await loadSuggestions()).toBeUndefined();
  });

  it('fails without the gateway key and stores nothing', async () => {
    const { asAdmin, loadSuggestions, talkId } = await seed();

    vi.stubEnv('AI_GATEWAY_API_KEY', '');

    await expect(
      asAdmin.action(api.talks.suggestTalkDetails, { talkId })
    ).resolves.toEqual({
      message: DETAILS_SUGGEST_MESSAGES.TOKEN_MISSING,
      status: 'failed',
    });
    expect(await loadSuggestions()).toBeUndefined();
  });

  it('rejects a non-admin', async () => {
    const { loadSuggestions, t, talkId } = await seed();
    const { asUser: asMember } = await signInAs(t, {
      email: 'member@example.test',
      name: 'Member',
      role: 'user',
    });

    await expect(
      asMember.action(api.talks.suggestTalkDetails, { talkId })
    ).rejects.toThrow();
    expect(await loadSuggestions()).toBeUndefined();
  });
});

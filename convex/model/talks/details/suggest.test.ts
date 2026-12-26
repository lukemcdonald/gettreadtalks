import type { AiGatewayReplies } from '../../../test.msw';

import { describe, expect, it, vi } from 'vitest';

import { internal } from '../../../_generated/api';
import { serveAiGateway } from '../../../test.msw';
import { createConvexTest } from '../../../test.setup';
import { insertSpeaker } from '../../speakers/test.factory';
import { insertTopic } from '../../topics/test.factory';
import { DETAILS_SUGGEST_ERROR_MESSAGE } from '../detailsSuggest';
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
    // A filled summary and study leave details as the only step that generates.
    const id = await insertTalk(ctx, { speakerId, summary: 'Saved summary.' });

    await ctx.db.insert('talkFeatures', {
      body: 'Saved study.',
      generatedAt: Date.now(),
      kind: 'study',
      talkId: id,
      updatedAt: Date.now(),
    });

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
  async function draftTalk() {
    await t.action(internal.talks.draftTalkFromTranscript, { talkId });
  }

  async function loadSuggestions() {
    const talk = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    return talk?.detailSuggestions;
  }

  return { draftTalk, grace, loadSuggestions, prayer, t, talkId };
}

describe('talk detail suggestions', () => {
  it('keeps only known topics and allowed formats', async () => {
    const { draftTalk, grace, loadSuggestions, prayer } = await seed();

    generateReturns({
      format: 'homily',
      scripture: ' Romans 8 ',
      speakerName: '',
      title: ' No Condemnation ',
      topics: ['grace', 'made-up', 'prayer'],
    });

    await draftTalk();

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
    const { draftTalk, loadSuggestions, t, talkId } = await seed({
      transcript: { sourceTitle: '  The Joy of the Lord  ' },
    });

    generateReturns({
      format: 'sermon',
      scripture: '',
      speakerName: '',
      title: 'Something Else',
      topics: [],
    });

    await draftTalk();

    const saved = await loadSuggestions();
    const talk = await t.run(async (ctx) => await ctx.db.get('talks', talkId));

    expect(saved?.title).toBe('The Joy of the Lord');
    expect(talk?.title).toBe('Grace Abounding');
  });

  it('falls back to the generated title when the video title is blank', async () => {
    const { draftTalk, loadSuggestions } = await seed({
      transcript: { sourceTitle: '   ' },
    });

    generateReturns({
      format: 'sermon',
      scripture: '',
      speakerName: '',
      title: 'Something Else',
      topics: [],
    });

    await draftTalk();

    const saved = await loadSuggestions();

    expect(saved?.title).toBe('Something Else');
  });

  it('sends the video description to the generator', async () => {
    const { draftTalk } = await seed({
      transcript: { sourceDescription: 'Text: Romans 8:28' },
    });
    const requests = generateReturns({
      format: '',
      scripture: '',
      speakerName: '',
      title: '',
      topics: [],
    });

    await draftTalk();

    expect(requests).toHaveLength(1);
    expect(JSON.stringify(requests[0]?.body)).toContain('Text: Romans 8:28');
  });

  it('keeps at most three topics', async () => {
    const { draftTalk, grace, loadSuggestions, prayer, t } = await seed();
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

    await draftTalk();

    const saved = await loadSuggestions();

    expect(saved?.topicIds).toEqual([grace, prayer, hope]);
    expect(saved?.topicIds).not.toContain(faith);
  });

  it('stores a plain failure when the generator errors', async () => {
    const { draftTalk, loadSuggestions } = await seed();

    generateReturns('error');

    await draftTalk();

    expect(await loadSuggestions()).toEqual({
      message: DETAILS_SUGGEST_ERROR_MESSAGE,
      status: 'failed',
    });
  });

  it('replaces earlier suggestions when drafted again', async () => {
    const { draftTalk, grace, loadSuggestions } = await seed();

    generateReturns({
      format: 'sermon',
      scripture: 'John 3',
      speakerName: '',
      title: 'First',
      topics: [],
    });
    await draftTalk();
    generateReturns({
      format: 'lecture',
      scripture: '',
      speakerName: '',
      title: 'Second',
      topics: ['grace'],
    });
    await draftTalk();

    const saved = await loadSuggestions();

    expect(saved).toMatchObject({
      format: 'lecture',
      status: 'ready',
      topicIds: [grace],
    });
    expect(saved?.scripture).toBeUndefined();
  });

  it('stores nothing without a transcript', async () => {
    const { draftTalk, loadSuggestions } = await seed({
      withTranscript: false,
    });

    await draftTalk();

    expect(await loadSuggestions()).toBeUndefined();
  });

  it('stores nothing without the gateway key', async () => {
    const { draftTalk, loadSuggestions } = await seed();

    vi.stubEnv('AI_GATEWAY_API_KEY', '');

    await draftTalk();

    expect(await loadSuggestions()).toBeUndefined();
  });
});

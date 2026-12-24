import type { Doc, Id } from './_generated/dataModel';
import type { WithoutSystemFields } from 'convex/server';

import { describe, expect, it } from 'vitest';

import { answerTaskRequest } from '../src/features/mcp/tasks';
import { api, internal } from './_generated/api';
import { insertSpeaker } from './model/speakers/test.factory';
import { insertTalk } from './model/talks/test.factory';
import { insertTalkOnTopic } from './model/topics/test.factory';
import { callTool, createApiKey, insertSpeakerAndTopics } from './test.mcp';
import { serveMediaIdApi } from './test.msw';
import {
  createConvexTest,
  holdScheduledFunctions,
  signInAs,
} from './test.setup';

type ConvexTest = ReturnType<typeof createConvexTest>;

describe('draft talk tools', () => {
  // The run is held, so each test sets the state it wants to read.
  holdScheduledFunctions();

  const MINUTE_MS = 60 * 1000;
  const mediaUrl = 'https://youtu.be/HJRECCqWQTE';

  async function seedDraft(
    draft: Partial<WithoutSystemFields<Doc<'talks'>>> = {},
    role: 'admin' | 'user' = 'admin'
  ) {
    const t = createConvexTest();
    const { asUser, userId } = await signInAs(t, {
      email: 'luke@example.test',
      role,
    });
    const seeded = await t.run(async (ctx) => {
      const seeds = await insertSpeakerAndTopics(ctx);
      const talkId = await insertTalk(ctx, {
        mediaUrl,
        slug: '',
        speakerId: undefined,
        status: 'draft',
        title: '',
        ...draft,
      });

      return { ...seeds, talkId };
    });
    const apiKey = await createApiKey(t, { scopes: ['content:write'], userId });
    const callDraftTool = async (
      name: string,
      toolArgs: Record<string, unknown> = {}
    ) => {
      const { body } = await callTool(t, {
        apiKey,
        name,
        toolArgs: { talk: seeded.talkId, ...toolArgs },
      });
      return body.result;
    };

    return {
      ...seeded,
      asUser,
      getDraft: (toolArgs?: Record<string, unknown>) =>
        callDraftTool('get_draft_talk', toolArgs),
      insertFetch: (
        fetch: Partial<WithoutSystemFields<Doc<'talkTranscriptFetches'>>>
      ) =>
        t.run(
          async (ctx) =>
            await ctx.db.insert('talkTranscriptFetches', {
              checkedAt: Date.now(),
              continueDraft: true,
              status: 'success',
              talkId: seeded.talkId,
              ...fetch,
            })
        ),
      loadTalk: () =>
        t.run(async (ctx) => await ctx.db.get('talks', seeded.talkId)),
      t,
      updateDraft: (toolArgs: Record<string, unknown>) =>
        callDraftTool('update_draft_talk', toolArgs),
      userId,
    };
  }

  const finished = {
    detailSuggestions: { status: 'ready' as const, title: 'God With Us' },
    generationRunId: 'run',
    hasTranscript: true,
    summary: 'A summary.',
  };

  async function insertStudy(t: ConvexTest, args: { talkId: Id<'talks'> }) {
    await t.run(async (ctx) => {
      await ctx.db.insert('talkFeatures', {
        body: 'A study.',
        generatedAt: Date.now(),
        kind: 'study',
        talkId: args.talkId,
        updatedAt: Date.now(),
      });
    });
  }

  it('follows a new talk from create_talk by ID or edit link', async () => {
    serveMediaIdApi();
    const { t, userId } = await seedDraft();
    const apiKey = await createApiKey(t, { scopes: ['content:write'], userId });
    const created = await callTool(t, {
      apiKey,
      name: 'create_talk',
      toolArgs: { mediaUrl: 'https://vimeo.com/123456789' },
    });
    const { editUrl, talkId } = created.body.result.structuredContent.talk;

    const results = await Promise.all(
      [talkId, editUrl, `${editUrl}?tab=study`].map((reference) =>
        callTool(t, {
          apiKey,
          name: 'get_draft_talk',
          toolArgs: { talk: reference },
        })
      )
    );

    expect(
      results.map(({ body }) => ({
        state: body.result.structuredContent.progress.state,
        talkId: body.result.structuredContent.talk.talkId,
      }))
    ).toEqual([
      { state: 'working', talkId },
      { state: 'working', talkId },
      { state: 'working', talkId },
    ]);
  });

  it.each([
    {
      draft: {},
      fetch: { status: 'pending' as const },
      name: 'the transcript is being fetched',
      state: 'working',
    },
    {
      draft: { draftSummary: 'pending', hasTranscript: true },
      fetch: {},
      name: 'the summary is being drafted',
      state: 'working',
    },
    {
      draft: { generationRunId: 'run', hasTranscript: true },
      fetch: { generationRunId: 'run' },
      name: 'drafting is about to start',
      state: 'working',
    },
    {
      draft: {
        draftSummary: 'Summary service returned an error.',
        generationRunId: 'run',
        hasTranscript: true,
      },
      fetch: { generationRunId: 'run' },
      name: 'the summary failed and the study is about to start',
      state: 'working',
    },
    {
      draft: { generationRunId: 'run', hasTranscript: true },
      fetch: {
        checkedAt: Date.now() - 20 * MINUTE_MS,
        generationRunId: 'run',
      },
      name: 'the run died between steps',
      state: 'stopped',
    },
    {
      draft: { hasTranscript: true },
      fetch: { generationRunId: 'run' },
      name: 'the run was canceled between steps',
      state: 'stopped',
    },
    {
      draft: { generationRunId: 'run', hasTranscript: true },
      fetch: {},
      name: 'a retried transcript arrived, which starts no drafting',
      state: 'stopped',
    },
    {
      draft: {},
      fetch: {
        errorCode: 'NEEDS_CONFIRMATION' as const,
        message: 'Costs credits.',
        status: 'failed' as const,
      },
      name: 'the transcript cost needs confirming',
      state: 'needs_admin',
    },
    {
      draft: {},
      fetch: {
        errorCode: 'NO_TRANSCRIPT' as const,
        message: 'No transcript is available for this talk.',
        status: 'failed' as const,
      },
      name: 'the transcript failed',
      state: 'failed',
    },
    {
      draft: {
        draftStudy: 'Study service is not configured.',
        draftSummary: 'Summary service is not configured.',
        generationRunId: 'run',
        hasTranscript: true,
      },
      fetch: { generationRunId: 'run' },
      name: 'the drafting service is off',
      state: 'failed',
    },
    {
      draft: {},
      fetch: {
        errorCode: 'UNSUPPORTED_URL' as const,
        message: 'This link is not supported.',
        status: 'failed' as const,
      },
      name: 'the link has no transcript to draft from',
      state: 'failed',
    },
    {
      draft: {},
      fetch: { status: 'canceled' as const },
      name: 'the run was canceled',
      state: 'stopped',
    },
    {
      draft: { draftSummary: 'pending', hasTranscript: true },
      fetch: { checkedAt: Date.now() - 20 * MINUTE_MS },
      name: 'the run died partway',
      state: 'stopped',
    },
  ])('reports $state when $name', async ({ draft, fetch, state }) => {
    const { getDraft, insertFetch } = await seedDraft(draft);
    await insertFetch(fetch);

    const { structuredContent } = await getDraft();

    expect(structuredContent.progress.state).toBe(state);
    expect(structuredContent.suggestions).toBeNull();
  });

  describe('between the transcript and the first draft', () => {
    async function finishTranscript(t: ConvexTest) {
      await t.run(async (ctx) => {
        const run = await ctx.db
          .query('talkTranscriptFetches')
          .order('desc')
          .first();
        await ctx.runMutation(internal.talks.completeTalkTranscriptFetch, {
          runId: run?._id as Id<'talkTranscriptFetches'>,
          status: 'success',
          talkId: run?.talkId as Id<'talks'>,
          text: 'A transcript.',
        });
      });
    }

    it('keeps a new talk working', async () => {
      serveMediaIdApi();
      const { getDraft, t, userId } = await seedDraft();
      const apiKey = await createApiKey(t, {
        scopes: ['content:write'],
        userId,
      });
      const created = await callTool(t, {
        apiKey,
        name: 'create_talk',
        toolArgs: { mediaUrl: 'https://vimeo.com/123456789' },
      });
      await finishTranscript(t);

      const { structuredContent } = await getDraft({
        talk: created.body.result.structuredContent.talk.talkId,
      });

      expect(structuredContent.progress).toMatchObject({
        state: 'working',
        steps: { summary: { state: 'not_run' }, transcript: { state: 'done' } },
      });
    });

    it('keeps a talk working after the admin confirms its transcript cost', async () => {
      const { asUser, getDraft, insertFetch, t, talkId } = await seedDraft();
      await insertFetch({ errorCode: 'NEEDS_CONFIRMATION', status: 'failed' });
      await asUser.mutation(api.talks.createTalkTranscriptFetch, {
        confirmCost: true,
        talkId,
      });
      await finishTranscript(t);

      const { structuredContent } = await getDraft();

      expect(structuredContent.progress.state).toBe('working');
    });
  });

  it('reports finished work with suggestions apart from saved details', async () => {
    const { getDraft, hopeId, insertFetch, t, talkId } =
      await seedDraft(finished);
    await insertFetch({});
    await insertStudy(t, { talkId });
    await t.run(async (ctx) => {
      await ctx.db.patch('talks', talkId, {
        detailSuggestions: {
          format: 'sermon',
          scripture: 'Matthew 1:18-25',
          speakerName: 'Pastor Philip Anthony Mitchell',
          status: 'ready',
          title: 'God With Us',
          topicIds: [hopeId],
        },
      });
    });

    const { structuredContent } = await getDraft();

    expect(structuredContent.progress.state).toBe('finished');
    expect(structuredContent.suggestions).toEqual({
      format: 'sermon',
      scripture: 'Matthew 1:18-25',
      speakerName: 'Pastor Philip Anthony Mitchell',
      speakerSlug: 'philip-anthony-mitchell',
      title: 'God With Us',
      topics: ['hope'],
    });
    expect(structuredContent.talk).toMatchObject({
      format: null,
      scripture: null,
      speakerName: null,
      title: null,
      topics: [],
    });
  });

  it('gives the reason for a failed step and still returns the suggestions', async () => {
    const { getDraft, insertFetch } = await seedDraft({
      ...finished,
      draftStudy: 'Study service returned an error.',
    });
    await insertFetch({});

    const { structuredContent } = await getDraft();

    expect(structuredContent.progress).toMatchObject({
      state: 'failed',
      steps: {
        study: {
          message: 'Study service returned an error.',
          state: 'failed',
        },
        summary: { message: null, state: 'done' },
      },
    });
    expect(structuredContent.suggestions.title).toBe('God With Us');
  });

  it('keeps a task open when one check crashes', async () => {
    const { insertFetch, t, talkId, userId } = await seedDraft();
    await insertFetch({});
    // A talk never has two studies, so reading this one throws.
    await insertStudy(t, { talkId });
    await insertStudy(t, { talkId });
    const apiKey = await createApiKey(t, { scopes: ['content:write'], userId });

    const response = await answerTaskRequest(
      new Request('https://www.gettreadtalks.com/mcp', {
        headers: { Authorization: `Bearer ${apiKey}` },
        method: 'POST',
      }),
      {
        callDraftTool: async (request) =>
          await t.fetch('/mcp', {
            body: await request.text(),
            headers: Object.fromEntries(request.headers),
            method: 'POST',
          }),
        taskRequest: {
          id: 7,
          method: 'tasks/get',
          params: { taskId: talkId },
        },
      }
    );

    await expect(response.json()).resolves.toMatchObject({
      error: { code: -32_603 },
      id: 7,
    });
  });

  it('starts nothing when checking on a draft', async () => {
    const { getDraft, t } = await seedDraft();
    const loadRows = () =>
      t.run(async (ctx) => ({
        fetches: await ctx.db.query('talkTranscriptFetches').collect(),
        scheduled: await ctx.db.system.query('_scheduled_functions').collect(),
        talks: await ctx.db.query('talks').collect(),
      }));
    const before = await loadRows();

    await getDraft();

    expect(await loadRows()).toEqual(before);
  });

  it('saves approved details to a blank draft', async () => {
    const { hopeId, loadTalk, promisesId, speakerId, t, updateDraft } =
      await seedDraft();

    const result = await updateDraft({
      format: 'sermon',
      scripture: 'Matthew 1:18-25',
      speaker: 'Philip Anthony Mitchell',
      title: 'God With Us',
      topics: ['Hope', 'promises'],
    });

    expect(result.structuredContent.talk).toMatchObject({
      speakerName: 'Philip Anthony Mitchell',
      title: 'God With Us',
      topics: ['hope', 'promises'],
    });
    expect(await loadTalk()).toMatchObject({
      format: 'sermon',
      scripture: 'Matthew 1:18-25',
      slug: 'god-with-us',
      speakerId,
      status: 'draft',
      title: 'God With Us',
    });
    const topicRows = await t.run(
      async (ctx) => await ctx.db.query('talksOnTopics').collect()
    );
    expect(topicRows.map((row) => row.topicId).toSorted()).toEqual(
      [hopeId, promisesId].toSorted()
    );
  });

  it('keeps the details a call leaves out', async () => {
    const { loadTalk, updateDraft } = await seedDraft({
      format: 'sermon',
      scripture: 'Romans 8',
      slug: 'grace',
      title: 'Grace',
    });

    await updateDraft({ speaker: 'philip-anthony-mitchell' });

    expect(await loadTalk()).toMatchObject({
      format: 'sermon',
      scripture: 'Romans 8',
      slug: 'grace',
      title: 'Grace',
    });
  });

  it('replaces a saved detail only when the call names it', async () => {
    const { loadTalk, updateDraft } = await seedDraft({
      scripture: 'Romans 8',
      slug: 'grace',
      title: 'Grace',
    });
    const changes = { format: 'sermon', scripture: 'Matthew 1', title: 'New' };

    const refused = await updateDraft({ ...changes, replace: ['title'] });

    expect(refused.isError).toBe(true);
    expect(refused.content[0].text).toContain('scripture (Romans 8)');
    expect(refused.content[0].text).not.toContain('title (Grace)');
    const unchanged = await loadTalk();
    expect(unchanged).toMatchObject({ scripture: 'Romans 8', title: 'Grace' });
    expect(unchanged?.format).toBeUndefined();

    await updateDraft({ ...changes, replace: ['scripture', 'title'] });

    expect(await loadTalk()).toMatchObject({
      format: 'sermon',
      scripture: 'Matthew 1',
      slug: 'new',
      title: 'New',
    });
  });

  it.each([
    { change: { format: 'debate' }, name: 'format', saved: 'sermon' },
    { change: { speaker: 'john-owen' }, name: 'speaker', saved: 'Mitchell' },
    { change: { topics: ['hope'] }, name: 'topics', saved: 'hope, promises' },
  ])('refuses to replace a saved $name unasked', async (scenario) => {
    const { change, name, saved } = scenario;
    const { hopeId, promisesId, speakerId, t, talkId, updateDraft } =
      await seedDraft({ format: 'sermon' });
    const loadRows = () =>
      t.run(async (ctx) => ({
        talk: await ctx.db.get('talks', talkId),
        topics: await ctx.db.query('talksOnTopics').collect(),
      }));
    await t.run(async (ctx) => {
      await insertSpeaker(ctx, { slug: 'john-owen' });
      await ctx.db.patch('talks', talkId, { speakerId });
      await insertTalkOnTopic(ctx, { talkId, topicId: hopeId });
      await insertTalkOnTopic(ctx, { talkId, topicId: promisesId });
    });
    const before = await loadRows();

    const refused = await updateDraft(change);

    expect(refused.isError).toBe(true);
    expect(refused.content[0].text).toContain(`${name} (`);
    expect(refused.content[0].text).toContain(saved);
    expect(await loadRows()).toEqual(before);

    const replaced = await updateDraft({ ...change, replace: [name] });

    expect(replaced.isError).toBeUndefined();
    expect(await loadRows()).not.toEqual(before);
  });

  it('accepts the saved topics in another order', async () => {
    const { updateDraft } = await seedDraft();
    await updateDraft({ topics: ['hope', 'promises'] });

    const result = await updateDraft({ topics: ['promises', 'hope'] });

    expect(result.structuredContent.talk.topics).toHaveLength(2);
  });

  it('refuses a call with nothing to save', async () => {
    const { updateDraft } = await seedDraft({ title: 'Grace' });

    const result = await updateDraft({ title: ' ' });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('Nothing was saved.');
  });

  it.each([
    { draft: { slug: 'custom' }, name: 'was set by hand', slug: 'custom' },
    {
      draft: { publishedAt: Date.UTC(2026, 0, 1), slug: 'grace' },
      name: 'was live before',
      slug: 'grace',
    },
  ])('keeps a slug that $name', async ({ draft, slug }) => {
    const { loadTalk, updateDraft } = await seedDraft({
      title: 'Grace',
      ...draft,
    });

    await updateDraft({ replace: ['title'], title: 'New' });

    expect(await loadTalk()).toMatchObject({ slug, title: 'New' });
  });

  it('saves nothing for an unknown speaker or topic and lists the choices', async () => {
    const { loadTalk, updateDraft } = await seedDraft();

    const result = await updateDraft({
      speaker: 'Pastor Phil Mitchell',
      title: 'God With Us',
      topics: ['Christmas'],
    });

    const [{ text }] = result.content;
    expect(result.isError).toBe(true);
    expect(text).toContain('Nothing was saved.');
    expect(text).toContain('philip-anthony-mitchell');
    expect(text).toContain('hope, promises');
    expect(await loadTalk()).toMatchObject({ title: '' });
  });

  it("refuses a title the speaker's other talk already has", async () => {
    const { loadTalk, speakerId, t, updateDraft } = await seedDraft();
    const otherId = await t.run(
      async (ctx) => await insertTalk(ctx, { slug: 'god-with-us', speakerId })
    );

    const result = await updateDraft({
      speaker: 'philip-anthony-mitchell',
      title: 'God With Us',
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain(`/manage/talks/${otherId}`);
    expect(await loadTalk()).toMatchObject({ title: '' });
  });

  it('refuses a published talk', async () => {
    const { getDraft, loadTalk, speakerId, t, talkId, updateDraft } =
      await seedDraft({ slug: 'grace', status: 'published', title: 'Grace' });
    // A talk that could be saved, so only its status can be the reason.
    await t.run(async (ctx) => {
      await ctx.db.patch('talks', talkId, { speakerId });
    });

    const results = [await getDraft(), await updateDraft({ format: 'sermon' })];

    expect(results.map((result) => result.content[0].text)).toEqual([
      expect.stringContaining('already published'),
      expect.stringContaining('already published'),
    ]);
    const unchanged = await loadTalk();
    expect(unchanged?.format).toBeUndefined();
  });

  it('refuses an unknown talk', async () => {
    const { getDraft, updateDraft } = await seedDraft();

    const results = [
      await getDraft({ talk: 'nope' }),
      await updateDraft({ format: 'sermon', talk: 'nope' }),
    ];

    expect(results.map((result) => result.isError)).toEqual([true, true]);
  });

  it('refuses a user who is not an admin without saying whether the talk exists', async () => {
    const { getDraft, loadTalk, updateDraft } = await seedDraft({}, 'user');

    const results = [
      await getDraft(),
      await getDraft({ talk: 'nope' }),
      await updateDraft({ title: 'God With Us' }),
    ];

    expect(new Set(results.map((result) => result.content[0].text)).size).toBe(
      1
    );
    expect(results[0].content[0].text).toContain('Only TREAD Talks admins');
    expect(await loadTalk()).toMatchObject({ title: '' });
  });

  it.each(['get_draft_talk', 'update_draft_talk'])(
    'refuses %s on a connection that was not granted the permission',
    async (name) => {
      const { t, talkId, userId } = await seedDraft();

      const result = await callTool(t, {
        apiKey: await createApiKey(t, { scopes: ['favorites:write'], userId }),
        name,
        toolArgs: { talk: talkId },
      });

      expect(result.status).toBe(403);
    }
  );
});

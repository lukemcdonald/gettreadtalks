import type { Doc, Id } from './_generated/dataModel';
import type { WithoutSystemFields } from 'convex/server';

import { beforeEach, describe, expect, it } from 'vitest';

import { api, components, internal } from './_generated/api';
import { mcp } from './mcp';
import { insertSpeaker } from './model/speakers/test.factory';
import { insertTalk } from './model/talks/test.factory';
import { insertTopic } from './model/topics/test.factory';
import { serveMediaIdApi } from './test.msw';
import {
  createConvexTest,
  holdScheduledFunctions,
  signInAs,
  TEST_PASSWORD,
} from './test.setup';

type ConvexTest = ReturnType<typeof createConvexTest>;

const talk = { speakerSlug: 'john-bunyan', talkSlug: 'grace-abounding' };

async function seedTalk(t: ConvexTest) {
  return await t.run(async (ctx) => {
    const speakerId = await insertSpeaker(ctx, { slug: talk.speakerSlug });
    return await insertTalk(ctx, { slug: talk.talkSlug, speakerId });
  });
}

async function createApiKey(
  t: ConvexTest,
  args: { scopes?: string[]; userId: string }
) {
  const { apiKey } = await t.action(internal.mcp.createApiKeyForUser, args);
  return apiKey;
}

async function callTool(
  t: ConvexTest,
  args: { apiKey?: string; name: string; toolArgs?: Record<string, unknown> }
) {
  const response = await t.fetch('/mcp', {
    body: JSON.stringify({
      id: 1,
      jsonrpc: '2.0',
      method: 'tools/call',
      params: { arguments: args.toolArgs ?? {}, name: args.name },
    }),
    headers: {
      ...(args.apiKey ? { Authorization: `Bearer ${args.apiKey}` } : {}),
      'Content-Type': 'application/json',
      'MCP-Protocol-Version': '2025-06-18',
    },
    method: 'POST',
  });
  const text = await response.text();

  return {
    body: text ? JSON.parse(text) : null,
    headers: response.headers,
    status: response.status,
  };
}

describe('user MCP server', () => {
  it('passes the component lint apart from the shared draft permission', () => {
    // Reading a draft shares the draft permission, so an admin approves it once.
    expect(mcp.lint()).toEqual([expect.stringContaining('"get_draft_talk"')]);
  });

  it('resolves the signed-in Convex Auth user on the consent functions', async () => {
    const t = createConvexTest();
    const { asUser } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });

    await expect(
      asUser.mutation(api.mcp.findAuthRequest, { userCode: 'ABCD-EFGH' })
    ).resolves.toBeNull();
    await expect(
      t.mutation(api.mcp.findAuthRequest, { userCode: 'ABCD-EFGH' })
    ).rejects.toThrow('Not signed in');
  });

  it('issues a device token that acts as the user who approved it', async () => {
    const t = createConvexTest();
    const talkId = await seedTalk(t);
    const { asUser, userId } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });
    await t.run(async (ctx) => {
      await ctx.db.insert('userFavoriteTalks', { talkId, userId });
    });
    const postForm = async (path: string, form: Record<string, string>) => {
      const response = await t.fetch(path, {
        body: new URLSearchParams(form).toString(),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        method: 'POST',
      });
      return await response.json();
    };

    const device = await postForm('/mcp/oauth/device', {
      client_id: 'mcp-agent',
      scope: 'favorites:read',
    });
    const requestId = await asUser.mutation(api.mcp.findAuthRequest, {
      userCode: device.user_code,
    });
    await asUser.action(api.mcp.authorize, {
      approve: true,
      requestId: requestId ?? '',
      userCode: device.user_code,
    });
    const token = await postForm('/mcp/oauth/token', {
      client_id: 'mcp-agent',
      device_code: device.device_code,
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
    });
    const result = await callTool(t, {
      apiKey: token.access_token,
      name: 'list_my_favorites',
    });

    expect(result.body.result.structuredContent.talks).toMatchObject([
      { talkSlug: talk.talkSlug },
    ]);
  });

  it("lists only the caller's favorites", async () => {
    const t = createConvexTest();
    const talkId = await seedTalk(t);
    const luke = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });
    const other = await signInAs(t, {
      email: 'other@example.test',
      role: 'user',
    });
    await t.run(async (ctx) => {
      await ctx.db.insert('userFavoriteTalks', {
        talkId,
        userId: other.userId,
      });
    });

    const lukeList = await callTool(t, {
      apiKey: await createApiKey(t, {
        scopes: ['favorites:read'],
        userId: luke.userId,
      }),
      name: 'list_my_favorites',
    });
    const otherList = await callTool(t, {
      apiKey: await createApiKey(t, {
        scopes: ['favorites:read'],
        userId: other.userId,
      }),
      name: 'list_my_favorites',
    });

    expect(lukeList.body.result.structuredContent.talks).toEqual([]);
    expect(otherList.body.result.structuredContent.talks).toMatchObject([
      { talkSlug: talk.talkSlug, url: expect.stringContaining('/talks/') },
    ]);
  });

  it('refuses a write tool on a read-only connection', async () => {
    const t = createConvexTest();
    await seedTalk(t);
    const { userId } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });

    const result = await callTool(t, {
      apiKey: await createApiKey(t, { scopes: ['favorites:read'], userId }),
      name: 'favorite_talk',
      toolArgs: talk,
    });

    expect(result.status).toBe(403);
    expect(result.headers.get('WWW-Authenticate')).toContain(
      'insufficient_scope'
    );
  });

  it('asks for sign-in when the request has no token', async () => {
    const t = createConvexTest();

    const result = await callTool(t, { name: 'list_my_favorites' });

    expect(result.status).toBe(401);
    // Agents start sign-in from this address, so it must be the site's.
    expect(result.headers.get('WWW-Authenticate')).toContain(
      'https://www.gettreadtalks.com/.well-known/oauth-protected-resource'
    );
  });

  it('refuses a key issued for another address', async () => {
    const t = createConvexTest();
    const { userId } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });

    async function callWithKeyFor(resource: string) {
      const apiKey = `mcp_key_${resource}`;
      const digest = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(apiKey)
      );
      const hash = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, '0')
      ).join('');
      await t.mutation(components.mcp.grants.createApiKey, {
        hash,
        name: 'Sample key',
        resource,
        scopes: ['favorites:read'],
        userId,
      });

      return await callTool(t, { apiKey, name: 'list_my_favorites' });
    }

    const current = await callWithKeyFor('https://www.gettreadtalks.com/mcp');
    const previous = await callWithKeyFor(
      'https://test-deployment.convex.site/mcp'
    );

    expect(current.status).toBe(200);
    expect(previous.status).toBe(401);
  });

  it('keeps one favorite when favorite_talk repeats, and unfavorite_talk removes it', async () => {
    const t = createConvexTest();
    const talkId = await seedTalk(t);
    const { userId } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });
    const apiKey = await createApiKey(t, { userId });
    const loadFavorites = () =>
      t.run(
        async (ctx) =>
          await ctx.db
            .query('userFavoriteTalks')
            .withIndex('by_userId_and_talkId', (q) =>
              q.eq('userId', userId).eq('talkId', talkId)
            )
            .collect()
      );

    await callTool(t, { apiKey, name: 'favorite_talk', toolArgs: talk });
    await callTool(t, { apiKey, name: 'favorite_talk', toolArgs: talk });
    expect(await loadFavorites()).toHaveLength(1);

    await callTool(t, { apiKey, name: 'unfavorite_talk', toolArgs: talk });
    expect(await loadFavorites()).toHaveLength(0);
  });

  it('finishes and lists a talk, and unfinish_talk clears it', async () => {
    const t = createConvexTest();
    await seedTalk(t);
    const { userId } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });
    const apiKey = await createApiKey(t, { userId });
    const listFinished = async () => {
      const result = await callTool(t, {
        apiKey,
        name: 'list_my_finished_talks',
      });
      return result.body.result.structuredContent.talks;
    };

    await callTool(t, { apiKey, name: 'finish_talk', toolArgs: talk });
    expect(await listFinished()).toMatchObject([{ talkSlug: talk.talkSlug }]);

    await callTool(t, { apiKey, name: 'unfinish_talk', toolArgs: talk });
    expect(await listFinished()).toEqual([]);
  });

  it('tells the model when a talk is not found', async () => {
    const t = createConvexTest();
    const { userId } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });

    const result = await callTool(t, {
      apiKey: await createApiKey(t, { userId }),
      name: 'favorite_talk',
      toolArgs: talk,
    });

    expect(result.body.result.isError).toBe(true);
    expect(result.body.result.content[0].text).toContain('search_talks');
  });

  it('refuses to favorite a draft talk', async () => {
    const t = createConvexTest();
    const talkId = await seedTalk(t);
    await t.run(async (ctx) => {
      await ctx.db.patch(talkId, { status: 'draft' });
    });
    const { userId } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });

    const result = await callTool(t, {
      apiKey: await createApiKey(t, { userId }),
      name: 'favorite_talk',
      toolArgs: talk,
    });

    expect(result.body.result.isError).toBe(true);
    const favorites = await t.run(
      async (ctx) => await ctx.db.query('userFavoriteTalks').collect()
    );
    expect(favorites).toEqual([]);
  });

  it('removes a favorite after its talk is unpublished', async () => {
    const t = createConvexTest();
    const talkId = await seedTalk(t);
    const { userId } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });
    const apiKey = await createApiKey(t, { userId });

    await callTool(t, { apiKey, name: 'favorite_talk', toolArgs: talk });
    await t.run(async (ctx) => {
      await ctx.db.patch(talkId, { status: 'draft' });
    });
    const result = await callTool(t, {
      apiKey,
      name: 'unfavorite_talk',
      toolArgs: talk,
    });

    expect(result.body.result.isError).toBeFalsy();
    const favorites = await t.run(
      async (ctx) => await ctx.db.query('userFavoriteTalks').collect()
    );
    expect(favorites).toEqual([]);
  });

  it('rejects a token issued before the account was deleted', async () => {
    const t = createConvexTest();
    const { asUser, userId } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });
    const apiKey = await createApiKey(t, { userId });

    await asUser.mutation(api.users.deleteUser, { password: TEST_PASSWORD });
    const result = await callTool(t, { apiKey, name: 'list_my_favorites' });

    expect(result.status).toBe(401);
  });

  it('fails closed when a key outlives its user record', async () => {
    const t = createConvexTest();
    const { userId } = await signInAs(t, {
      email: 'luke@example.test',
      role: 'user',
    });
    const apiKey = await createApiKey(t, { userId });

    await t.run(async (ctx) => {
      await ctx.db.delete('users', userId);
    });
    const result = await callTool(t, { apiKey, name: 'list_my_favorites' });

    expect(result.body.result.isError).toBe(true);
  });
});

describe('create_talk', () => {
  // A new draft schedules a transcript fetch, which must not reach the network.
  holdScheduledFunctions();

  // Every lookup fails unless a test serves IDs, so these drafts also prove an outage does not block.
  beforeEach(() => {
    serveMediaIdApi();
  });

  const mediaUrl = 'https://youtu.be/HJRECCqWQTE';
  const sermon = {
    format: 'sermon',
    mediaUrl,
    scripture: 'Matthew 1:18–25',
    speaker: 'Philip Anthony Mitchell',
    title: 'God With Us',
    topics: ['Hope', 'Promises of God'],
  };

  async function seedCreateTalk(role: 'admin' | 'user' = 'admin') {
    const t = createConvexTest();
    const { userId } = await signInAs(t, {
      email: 'luke@example.test',
      role,
    });
    const seeded = await t.run(async (ctx) => ({
      hopeId: await insertTopic(ctx, { slug: 'hope', title: 'Hope' }),
      promisesId: await insertTopic(ctx, {
        slug: 'promises',
        title: 'Promises of God',
      }),
      speakerId: await insertSpeaker(ctx, {
        firstName: 'Philip Anthony',
        lastName: 'Mitchell',
        slug: 'philip-anthony-mitchell',
      }),
    }));
    const apiKey = await createApiKey(t, { scopes: ['content:write'], userId });

    return {
      ...seeded,
      apiKey,
      createTalk: async (toolArgs: Record<string, unknown>) => {
        const { body } = await callTool(t, {
          apiKey,
          name: 'create_talk',
          toolArgs,
        });
        return body.result;
      },
      loadTalks: () =>
        t.run(async (ctx) => await ctx.db.query('talks').collect()),
      t,
      userId,
    };
  }

  it('creates a draft with the given details and starts its transcript', async () => {
    const { createTalk, hopeId, loadTalks, promisesId, speakerId, t } =
      await seedCreateTalk();

    const result = await createTalk(sermon);

    const [draft, ...others] = await loadTalks();
    expect(others).toEqual([]);
    expect(draft).toMatchObject({
      format: 'sermon',
      mediaUrl,
      scripture: 'Matthew 1:18–25',
      slug: 'god-with-us',
      speakerId,
      status: 'draft',
      title: 'God With Us',
    });
    expect(result.structuredContent.progress.state).toBe('working');
    expect(result.structuredContent.talk).toEqual({
      createdAt: new Date(draft?._creationTime ?? 0).toISOString(),
      editUrl: expect.stringMatching(
        new RegExp(`^https://.+/manage/talks/${draft?._id}$`, 'u')
      ),
      format: 'sermon',
      mediaUrl,
      scripture: 'Matthew 1:18–25',
      speakerName: 'Philip Anthony Mitchell',
      status: 'draft',
      talkId: draft?._id,
      title: 'God With Us',
      topics: ['hope', 'promises'],
    });
    const { fetches, topicRows } = await t.run(async (ctx) => ({
      fetches: await ctx.db.query('talkTranscriptFetches').collect(),
      topicRows: await ctx.db.query('talksOnTopics').collect(),
    }));
    expect(topicRows.map((row) => row.topicId).toSorted()).toEqual(
      [hopeId, promisesId].toSorted()
    );
    expect(fetches).toMatchObject([{ status: 'pending', talkId: draft?._id }]);
  });

  it('creates a draft from a link alone', async () => {
    const { createTalk, loadTalks } = await seedCreateTalk();

    const result = await createTalk({ mediaUrl });

    expect(result.structuredContent.talk).toMatchObject({
      format: null,
      scripture: null,
      speakerName: null,
      title: null,
      topics: [],
    });
    expect(await loadTalks()).toMatchObject([{ status: 'draft', title: '' }]);
  });

  it('reports an unknown speaker and topic together with usable choices', async () => {
    const { createTalk, loadTalks } = await seedCreateTalk();

    const result = await createTalk({
      ...sermon,
      speaker: 'Pastor Phil Mitchell',
      topics: ['hope', 'Christmas'],
    });

    const [{ text }] = result.content;
    expect(result.isError).toBe(true);
    expect(text).toContain('"Pastor Phil Mitchell"');
    expect(text).toContain('philip-anthony-mitchell');
    expect(text).toContain('leave speaker out');
    expect(text).toContain('"Christmas"');
    expect(text).toContain('hope, promises');
    expect(await loadTalks()).toEqual([]);
  });

  it.each([
    {
      name: 'the same link',
      repeat: { mediaUrl: ` ${mediaUrl} ` },
    },
    {
      name: 'the same title and speaker under another link',
      repeat: { ...sermon, mediaUrl: 'https://vimeo.com/123456789' },
    },
  ])('returns the existing edit link for $name', async ({ repeat }) => {
    const { createTalk, loadTalks } = await seedCreateTalk();
    const first = await createTalk(sermon);

    const second = await createTalk(repeat);

    expect(second.isError).toBe(true);
    expect(second.content[0].text).toContain(
      first.structuredContent.talk.editUrl
    );
    expect(await loadTalks()).toHaveLength(1);
  });

  it('returns the existing edit link for another link to the same video', async () => {
    const otherUrl = 'https://www.youtube.com/watch?v=HJRECCqWQTE&t=30s';
    const mediaId = 'youtube:HJRECCqWQTE';
    serveMediaIdApi({ [mediaUrl]: mediaId, [otherUrl]: mediaId });
    const { createTalk, loadTalks } = await seedCreateTalk();
    const first = await createTalk({ mediaUrl });

    const second = await createTalk({ mediaUrl: otherUrl });

    expect(second.isError).toBe(true);
    expect(second.content[0].text).toContain(
      first.structuredContent.talk.editUrl
    );
    expect(await loadTalks()).toMatchObject([{ mediaId, mediaUrl }]);
  });

  it('creates a draft with a warning when the shared ID is only a web address', async () => {
    const page = 'https://church.example/watch';
    serveMediaIdApi({ [`${page}#1`]: page, [`${page}#2`]: page });
    const { apiKey, createTalk, loadTalks, t } = await seedCreateTalk();

    const first = await createTalk({ mediaUrl: `${page}#1` });
    const second = await createTalk({ mediaUrl: `${page}#2` });

    expect(first.structuredContent.possibleRepeatEditUrl).toBeNull();
    expect(second.structuredContent.possibleRepeatEditUrl).toBe(
      first.structuredContent.talk.editUrl
    );

    const later = await callTool(t, {
      apiKey,
      name: 'get_draft_talk',
      toolArgs: { talk: second.structuredContent.talk.talkId },
    });
    expect(later.body.result.structuredContent.possibleRepeatEditUrl).toBe(
      first.structuredContent.talk.editUrl
    );
    expect(await loadTalks()).toHaveLength(2);
  });

  it('refuses a link that is not a web address', async () => {
    const lookups = serveMediaIdApi();
    const { createTalk, loadTalks } = await seedCreateTalk();

    const result = await createTalk({ mediaUrl: 'not a link' });

    expect(result.isError).toBe(true);
    expect(lookups).toEqual([]);
    expect(await loadTalks()).toEqual([]);
  });

  it('refuses a user who is not an admin without naming catalog choices', async () => {
    const lookups = serveMediaIdApi();
    const { createTalk, loadTalks } = await seedCreateTalk('user');

    const result = await createTalk({ ...sermon, topics: ['unknown'] });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('Only TREAD Talks admins');
    expect(result.content[0].text).not.toContain('promises');
    expect(lookups).toEqual([]);
    expect(await loadTalks()).toEqual([]);
  });

  it('refuses an admin who lost the role after connecting', async () => {
    const { createTalk, loadTalks, t, userId } = await seedCreateTalk();
    await t.run(async (ctx) => {
      await ctx.db.patch('users', userId, { role: 'user' });
    });

    const result = await createTalk(sermon);

    expect(result.isError).toBe(true);
    expect(await loadTalks()).toEqual([]);
  });

  it('refuses a connection that was not granted the permission', async () => {
    const { t, userId } = await seedCreateTalk();

    const result = await callTool(t, {
      apiKey: await createApiKey(t, { scopes: ['favorites:write'], userId }),
      name: 'create_talk',
      toolArgs: sermon,
    });

    expect(result.status).toBe(403);
  });
});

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
      const hopeId = await insertTopic(ctx, { slug: 'hope', title: 'Hope' });
      const promisesId = await insertTopic(ctx, {
        slug: 'promises',
        title: 'Promises of God',
      });
      const speakerId = await insertSpeaker(ctx, {
        firstName: 'Philip Anthony',
        lastName: 'Mitchell',
        slug: 'philip-anthony-mitchell',
      });
      const talkId = await insertTalk(ctx, {
        mediaUrl,
        slug: '',
        speakerId: undefined,
        status: 'draft',
        title: '',
        ...draft,
      });

      return { hopeId, promisesId, speakerId, talkId };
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

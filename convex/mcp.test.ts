import { describe, expect, it } from 'vitest';

import { api, internal } from './_generated/api';
import { mcp } from './mcp';
import { insertSpeaker } from './model/speakers/test.factory';
import { insertTalk } from './model/talks/test.factory';
import { insertTopic } from './model/topics/test.factory';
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
  it('passes the component lint', () => {
    expect(mcp.lint()).toEqual([]);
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
    expect(result.headers.get('WWW-Authenticate')).toContain(
      '/.well-known/oauth-protected-resource'
    );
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

describe('admin talk tools', () => {
  holdScheduledFunctions();

  const sermon = {
    format: 'sermon',
    mediaUrl: 'https://youtu.be/HJRECCqWQTE',
    scripture: 'Matthew 1:18-25',
    speakerSlug: 'philip-anthony-mitchell',
    title: 'God With Us',
    topicSlugs: ['hope', 'promises'],
  };

  async function seedAdmin(role: 'admin' | 'user' = 'admin') {
    const t = createConvexTest();
    await t.run(async (ctx) => {
      await insertSpeaker(ctx, {
        firstName: 'Philip Anthony',
        lastName: 'Mitchell',
        slug: sermon.speakerSlug,
      });
      await insertTopic(ctx, { slug: 'hope', title: 'Hope' });
      await insertTopic(ctx, { slug: 'promises', title: 'Promises' });
    });
    const { userId } = await signInAs(t, {
      email: 'luke@example.test',
      role,
    });

    return { apiKey: await createApiKey(t, { userId }), t, userId };
  }

  const loadTalks = (t: ConvexTest) =>
    t.run(async (ctx) => await ctx.db.query('talks').collect());

  it('turns a sermon link into a draft with its details and starts generation', async () => {
    const { apiKey, t } = await seedAdmin();

    const result = await callTool(t, {
      apiKey,
      name: 'create_talk_draft',
      toolArgs: sermon,
    });
    const [draft] = await loadTalks(t);
    const { fetches, topics } = await t.run(async (ctx) => ({
      fetches: await ctx.db.query('talkTranscriptFetches').collect(),
      topics: await ctx.db.query('talksOnTopics').collect(),
    }));

    expect(result.body.result.structuredContent).toEqual({
      created: true,
      talk: {
        editUrl: expect.stringMatching(
          new RegExp(`^https://.+/manage/talks/${draft?._id}$`, 'u')
        ),
        speakerName: 'Philip Anthony Mitchell',
        status: 'draft',
        title: 'God With Us',
      },
    });
    expect(draft).toMatchObject({
      format: 'sermon',
      mediaUrl: sermon.mediaUrl,
      scripture: 'Matthew 1:18-25',
      slug: 'god-with-us',
      status: 'draft',
    });
    expect(topics).toHaveLength(2);
    expect(fetches).toMatchObject([{ status: 'pending', talkId: draft?._id }]);
  });

  const { speakerSlug: _speakerSlug, ...sermonWithoutSpeaker } = sermon;
  const audio = { ...sermon, mediaUrl: 'https://example.com/god-with-us.mp3' };

  it.each([
    {
      count: 1,
      created: false,
      first: sermon,
      name: 'the same video in another URL form',
      second: {
        ...sermon,
        mediaUrl: 'https://www.youtube.com/watch?v=HJRECCqWQTE&t=30s',
      },
      title: 'God With Us',
    },
    {
      count: 1,
      created: false,
      first: sermon,
      name: 'the same video without its speaker',
      second: sermonWithoutSpeaker,
      title: 'God With Us',
    },
    {
      count: 1,
      created: false,
      first: sermonWithoutSpeaker,
      name: 'the same video with a speaker added',
      second: sermon,
      title: 'God With Us',
    },
    {
      count: 1,
      created: false,
      first: audio,
      name: 'the same audio file',
      second: audio,
      title: 'God With Us',
    },
    {
      count: 2,
      created: true,
      first: sermon,
      name: 'another video',
      second: { ...sermon, mediaUrl: 'https://youtu.be/0SVTl4Xa5fY' },
      title: 'Emmanuel',
    },
    {
      count: 2,
      created: true,
      first: audio,
      name: 'another audio file',
      second: { ...audio, mediaUrl: 'https://example.com/emmanuel.mp3' },
      title: 'Emmanuel',
    },
  ])('answers created: $created for $name', async (testCase) => {
    const { apiKey, t } = await seedAdmin();
    await callTool(t, {
      apiKey,
      name: 'create_talk_draft',
      toolArgs: testCase.first,
    });

    const result = await callTool(t, {
      apiKey,
      name: 'create_talk_draft',
      toolArgs: { ...testCase.second, title: 'Emmanuel' },
    });

    expect(result.body.result.structuredContent).toMatchObject({
      created: testCase.created,
      talk: { title: testCase.title },
    });
    expect(await loadTalks(t)).toHaveLength(testCase.count);
  });

  it('links the talk that already has the title instead of creating another', async () => {
    const { apiKey, t } = await seedAdmin();
    await callTool(t, { apiKey, name: 'create_talk_draft', toolArgs: sermon });
    const [existing] = await loadTalks(t);

    const result = await callTool(t, {
      apiKey,
      name: 'create_talk_draft',
      toolArgs: audio,
    });

    expect(result.body.result.isError).toBe(true);
    expect(result.body.result.content[0].text).toContain(
      `/manage/talks/${existing?._id}`
    );
    expect(await loadTalks(t)).toHaveLength(1);
  });

  it('puts the full name first when many speakers share a first name', async () => {
    const { apiKey, t } = await seedAdmin();
    await t.run(async (ctx) => {
      for (let index = 0; index < 12; index += 1) {
        // oxlint-disable-next-line no-await-in-loop -- insertion order is the point
        await insertSpeaker(ctx, {
          firstName: 'John',
          lastName: `Other${index}`,
          slug: `john-other-${index}`,
        });
      }
      await insertSpeaker(ctx, { lastName: 'Piper', slug: 'john-piper' });
    });

    const result = await callTool(t, {
      apiKey,
      name: 'find_speakers',
      toolArgs: { name: 'John Piper' },
    });
    const { speakers } = result.body.result.structuredContent;

    expect(speakers[0].slug).toBe('john-piper');
    expect(speakers).toHaveLength(10);
  });

  it.each([
    { change: { speakerSlug: 'nobody' }, hint: 'find_speakers' },
    { change: { topicSlugs: ['hope', 'nothing'] }, hint: 'list_all_topics' },
    { change: { mediaUrl: 'youtu.be/HJRECCqWQTE' }, hint: 'https' },
    { change: { title: '  ' }, hint: 'title' },
  ])('writes nothing and hints at $hint for bad input', async (testCase) => {
    const { apiKey, t } = await seedAdmin();

    const result = await callTool(t, {
      apiKey,
      name: 'create_talk_draft',
      toolArgs: { ...sermon, ...testCase.change },
    });

    expect(result.body.result.isError).toBe(true);
    expect(result.body.result.content[0].text).toContain(testCase.hint);
    expect(await loadTalks(t)).toEqual([]);
  });

  it.each([
    { name: 'create_talk_draft', toolArgs: sermon },
    { name: 'find_speakers', toolArgs: { name: 'Mitchell' } },
    { name: 'list_all_topics', toolArgs: {} },
  ])('refuses $name for a user who is not an admin', async (testCase) => {
    const { apiKey, t } = await seedAdmin('user');

    const result = await callTool(t, { apiKey, ...testCase });

    expect(result.body.result.isError).toBe(true);
    expect(result.body.result.content[0].text).toContain('admins');
    expect(await loadTalks(t)).toEqual([]);
  });

  it('refuses a connection made before its user lost the admin role', async () => {
    const { apiKey, t, userId } = await seedAdmin();
    await t.run(async (ctx) => {
      await ctx.db.patch('users', userId, { role: 'user' });
    });

    const result = await callTool(t, {
      apiKey,
      name: 'create_talk_draft',
      toolArgs: sermon,
    });

    expect(result.body.result.isError).toBe(true);
    expect(await loadTalks(t)).toEqual([]);
  });

  it('refuses to create on an admin connection without talks:write', async () => {
    const { t, userId } = await seedAdmin();

    const result = await callTool(t, {
      apiKey: await createApiKey(t, { scopes: ['talks:read'], userId }),
      name: 'create_talk_draft',
      toolArgs: sermon,
    });

    expect(result.status).toBe(403);
  });

  it('looks up speakers with nothing published and topics with no talks', async () => {
    const { apiKey, t } = await seedAdmin();

    const speakers = await callTool(t, {
      apiKey,
      name: 'find_speakers',
      toolArgs: { name: 'Philip Anthony Mitchell' },
    });
    const topics = await callTool(t, { apiKey, name: 'list_all_topics' });

    expect(speakers.body.result.structuredContent.speakers).toEqual([
      { name: 'Philip Anthony Mitchell', slug: sermon.speakerSlug },
    ]);
    expect(topics.body.result.structuredContent.topics).toEqual([
      { slug: 'hope', title: 'Hope' },
      { slug: 'promises', title: 'Promises' },
    ]);
  });
});

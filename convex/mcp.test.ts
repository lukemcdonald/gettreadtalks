import { describe, expect, it } from 'vitest';

import { api, internal } from './_generated/api';
import { mcp } from './mcp';
import { insertSpeaker } from './model/speakers/test.factory';
import { insertTalk } from './model/talks/test.factory';
import { createConvexTest, signInAs, TEST_PASSWORD } from './test.setup';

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

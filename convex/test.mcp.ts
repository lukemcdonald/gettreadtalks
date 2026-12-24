import type { MutationCtx } from './_generated/server';
import type { createConvexTest } from './test.setup';

import { internal } from './_generated/api';
import { insertSpeaker } from './model/speakers/test.factory';
import { insertTopic } from './model/topics/test.factory';

type ConvexTest = ReturnType<typeof createConvexTest>;

export async function createApiKey(
  t: ConvexTest,
  args: { scopes?: string[]; userId: string }
) {
  const { apiKey } = await t.action(internal.mcp.createApiKeyForUser, args);
  return apiKey;
}

export async function callTool(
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

export async function insertSpeakerAndTopics(ctx: MutationCtx) {
  return {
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
  };
}

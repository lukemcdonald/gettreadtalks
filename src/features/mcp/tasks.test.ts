import { http, HttpResponse } from 'msw';

import { beforeEach, describe, expect, it, vi } from '@/test';
import { server } from '@/test/msw';

import { createAccountForwarder } from './account';

const CONVEX_MCP = 'https://sample-deployment-123.convex.site/mcp';
const TASKS = 'io.modelcontextprotocol/tasks';
const VERSION = '2026-07-28';

const forward = createAccountForwarder(() =>
  Promise.resolve(new Response('catalog'))
);

const talk = {
  createdAt: '2026-01-02T03:04:05.000Z',
  editUrl: 'https://www.gettreadtalks.com/manage/talks/talk1',
  talkId: 'talk1',
};

function buildToolResult(state: string) {
  return {
    content: [{ text: `Drafting is ${state}.`, type: 'text' }],
    structuredContent: { progress: { state }, suggestions: null, talk },
  };
}

function buildRequest(
  method: string,
  args: { params: Record<string, unknown>; supportsTasks?: boolean }
) {
  const { params, supportsTasks = true } = args;

  return new Request('https://www.gettreadtalks.com/mcp', {
    body: JSON.stringify({
      id: 7,
      jsonrpc: '2.0',
      method,
      params: {
        ...params,
        _meta: {
          'io.modelcontextprotocol/clientCapabilities': supportsTasks
            ? { extensions: { [TASKS]: {} } }
            : {},
          'io.modelcontextprotocol/protocolVersion': VERSION,
        },
      },
    }),
    headers: {
      Authorization: 'Bearer sample-token',
      'Content-Type': 'application/json',
      'MCP-Protocol-Version': VERSION,
      'Mcp-Method': method,
      'Mcp-Name': String(params.name ?? params.taskId),
    },
    method: 'POST',
  });
}

/** Convex answers every call with `result`. Returns the requests it received. */
function serveConvex(result: Record<string, unknown>) {
  const requests: Request[] = [];
  server.use(
    http.post(CONVEX_MCP, ({ request }) => {
      requests.push(request.clone());
      return HttpResponse.json({
        id: 7,
        jsonrpc: '2.0',
        result: { ...result, resultType: 'complete' },
      });
    })
  );

  return requests;
}

beforeEach(() => {
  vi.stubEnv(
    'NEXT_PUBLIC_CONVEX_URL',
    'https://sample-deployment-123.convex.cloud'
  );
});

describe('create_talk', () => {
  const params = { arguments: {}, name: 'create_talk' };

  it('answers with a task while the draft is being worked on', async () => {
    serveConvex(buildToolResult('working'));

    const response = await forward(buildRequest('tools/call', { params }));

    await expect(response.json()).resolves.toEqual({
      id: 7,
      jsonrpc: '2.0',
      result: {
        createdAt: talk.createdAt,
        lastUpdatedAt: expect.any(String),
        pollIntervalMs: 10_000,
        resultType: 'task',
        status: 'working',
        statusMessage: expect.stringContaining(talk.editUrl),
        taskId: 'talk1',
        ttlMs: null,
      },
    });
  });

  it.each([
    {
      name: 'the client cannot follow tasks',
      result: buildToolResult('working'),
      supportsTasks: false,
    },
    {
      name: 'no talk was created',
      result: {
        content: [{ text: 'No talk was created.', type: 'text' }],
        isError: true,
      },
      supportsTasks: true,
    },
  ])('answers with the normal result when $name', async (scenario) => {
    const { result, supportsTasks } = scenario;
    serveConvex(result);

    const response = await forward(
      buildRequest('tools/call', { params, supportsTasks })
    );

    await expect(response.json()).resolves.toMatchObject({
      result: { ...result, resultType: 'complete' },
    });
  });
});

describe('tasks/get', () => {
  const params = { taskId: 'talk1' };

  it('checks the draft with the same sign-in', async () => {
    const requests = serveConvex(buildToolResult('working'));

    const response = await forward(buildRequest('tasks/get', { params }));

    await expect(response.json()).resolves.toMatchObject({
      id: 7,
      result: {
        createdAt: talk.createdAt,
        resultType: 'complete',
        status: 'working',
        taskId: 'talk1',
        ttlMs: null,
      },
    });
    const [request] = requests;
    expect(request?.headers.get('Authorization')).toBe('Bearer sample-token');
    expect(request?.headers.get('Mcp-Method')).toBe('tools/call');
    expect(request?.headers.get('Mcp-Name')).toBe('get_draft_talk');
    await expect(request?.json()).resolves.toMatchObject({
      method: 'tools/call',
      params: {
        _meta: { 'io.modelcontextprotocol/protocolVersion': VERSION },
        arguments: { talk: 'talk1' },
        name: 'get_draft_talk',
      },
    });
  });

  it.each(['failed', 'finished', 'needs_admin', 'stopped'])(
    'ends the task with the draft when its work is %s',
    async (state) => {
      const result = buildToolResult(state);
      serveConvex(result);

      const response = await forward(buildRequest('tasks/get', { params }));

      await expect(response.json()).resolves.toMatchObject({
        result: { result, resultType: 'complete', status: 'completed' },
      });
    }
  );

  it('ends the task with the reason when the draft can no longer be read', async () => {
    const result = {
      content: [{ text: 'This talk is already published.', type: 'text' }],
      isError: true,
    };
    serveConvex(result);

    const response = await forward(buildRequest('tasks/get', { params }));

    await expect(response.json()).resolves.toMatchObject({
      result: { result, status: 'completed', taskId: 'talk1' },
    });
  });

  it('keeps the task open when one check crashes', async () => {
    serveConvex({
      content: [
        {
          text: 'Tool "get_draft_talk" failed. Please try again later.',
          type: 'text',
        },
      ],
      isError: true,
    });

    const response = await forward(buildRequest('tasks/get', { params }));

    await expect(response.json()).resolves.toMatchObject({
      error: { code: -32_603 },
      id: 7,
    });
  });

  it('passes on the sign-in challenge', async () => {
    server.use(
      http.post(CONVEX_MCP, () =>
        HttpResponse.json(
          { error: 'unauthorized' },
          { headers: { 'WWW-Authenticate': 'Bearer' }, status: 401 }
        )
      )
    );

    const response = await forward(buildRequest('tasks/get', { params }));

    expect(response.status).toBe(401);
    expect(response.headers.get('WWW-Authenticate')).toBe('Bearer');
  });

  it('refuses a request without a task ID', async () => {
    const response = await forward(buildRequest('tasks/get', { params: {} }));

    await expect(response.json()).resolves.toMatchObject({
      error: { code: -32_602 },
      id: 7,
    });
  });
});

it.each(['tasks/cancel', 'tasks/update'])(
  'acknowledges %s without contacting Convex',
  async (method) => {
    const response = await forward(
      buildRequest(method, { params: { taskId: 'talk1' } })
    );

    await expect(response.json()).resolves.toEqual({
      id: 7,
      jsonrpc: '2.0',
      result: { resultType: 'complete' },
    });
  }
);

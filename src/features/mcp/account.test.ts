import { http, HttpResponse, server } from '@/test';

import { createAccountForwarder, handleSignInRequest } from './account';

const CONVEX_SITE = 'https://sample-deployment-123.convex.site';
const SITE = 'https://www.gettreadtalks.com';

const forward = createAccountForwarder(() =>
  Promise.resolve(new Response('catalog'))
);

function buildToolCall(name: string, headers: Record<string, string> = {}) {
  return new Request(`${SITE}/mcp`, {
    body: JSON.stringify({
      id: 1,
      jsonrpc: '2.0',
      method: 'tools/call',
      params: { arguments: {}, name },
    }),
    headers: { 'Content-Type': 'application/json', ...headers },
    method: 'POST',
  });
}

beforeEach(() => {
  vi.stubEnv(
    'NEXT_PUBLIC_CONVEX_URL',
    'https://sample-deployment-123.convex.cloud'
  );
});

describe('createAccountForwarder', () => {
  it('answers catalog calls without contacting Convex', async () => {
    const response = await forward(buildToolCall('search_talks'));

    expect(await response.text()).toBe('catalog');
  });

  it('leaves a malformed body to the catalog', async () => {
    const response = await forward(
      new Request(`${SITE}/mcp`, { body: '{', method: 'POST' })
    );

    expect(await response.text()).toBe('catalog');
  });

  it('returns the sign-in challenge for an account call without a token', async () => {
    const challenge = `Bearer resource_metadata="${SITE}/.well-known/oauth-protected-resource/mcp"`;
    server.use(
      http.post(`${CONVEX_SITE}/mcp`, () =>
        HttpResponse.json(
          { error: 'unauthorized' },
          { headers: { 'WWW-Authenticate': challenge }, status: 401 }
        )
      )
    );

    const response = await forward(buildToolCall('list_my_favorites'));

    expect(response.status).toBe(401);
    expect(response.headers.get('WWW-Authenticate')).toBe(challenge);
  });

  it('forwards the token and call but not cookies, origin, or the client address', async () => {
    let forwarded: Request | undefined;
    server.use(
      http.post(`${CONVEX_SITE}/mcp`, ({ request }) => {
        forwarded = request.clone();
        return HttpResponse.json({ result: {} });
      })
    );

    await forward(
      buildToolCall('favorite_talk', {
        Authorization: 'Bearer sample-token',
        Cookie: 'session=sample',
        Origin: 'https://claude.ai',
        'X-Forwarded-For': '203.0.113.7',
      })
    );

    expect(forwarded?.headers.get('Authorization')).toBe('Bearer sample-token');
    expect(forwarded?.headers.get('Cookie')).toBeNull();
    expect(forwarded?.headers.get('Origin')).toBeNull();
    expect(forwarded?.headers.get('X-Forwarded-For')).toBeNull();
    await expect(forwarded?.json()).resolves.toMatchObject({
      params: { name: 'favorite_talk' },
    });
  });

  it('refuses a batch that mixes account and catalog tools, and forwards none of it', async () => {
    const response = await forward(
      new Request(`${SITE}/mcp`, {
        body: JSON.stringify(
          ['favorite_talk', 'search_talks'].map((name, id) => ({
            id,
            jsonrpc: '2.0',
            method: 'tools/call',
            params: { arguments: {}, name },
          }))
        ),
        method: 'POST',
      })
    );

    // The test network fails any request without a handler, so none was sent.
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: { message: expect.stringContaining('separate requests') },
    });
  });

  it('drops headers that described the compressed reply', async () => {
    server.use(
      http.post(`${CONVEX_SITE}/mcp`, () => {
        const body = new Blob([JSON.stringify({ result: 'ok' })])
          .stream()
          .pipeThrough(new CompressionStream('gzip'));
        return new HttpResponse(body, {
          headers: {
            'Content-Encoding': 'gzip',
            'Content-Type': 'application/json',
          },
        });
      })
    );

    const response = await forward(buildToolCall('list_my_favorites'));

    expect(response.headers.get('Content-Encoding')).toBeNull();
    await expect(response.json()).resolves.toEqual({ result: 'ok' });
  });

  it('serves the setup guide to a plain GET and leaves event streams to the catalog', async () => {
    server.use(
      http.get(`${CONVEX_SITE}/mcp`, () => HttpResponse.text('guide'))
    );

    const guide = await forward(new Request(`${SITE}/mcp`));
    const stream = await forward(
      new Request(`${SITE}/mcp`, { headers: { Accept: 'text/event-stream' } })
    );

    expect(await guide.text()).toBe('guide');
    expect(await stream.text()).toBe('catalog');
  });
});

describe('handleSignInRequest', () => {
  it('returns the sign-in redirect without following it', async () => {
    server.use(
      http.get(`${CONVEX_SITE}/mcp/oauth/authorize`, ({ request }) =>
        HttpResponse.redirect(
          `${SITE}/connect?state=${new URL(request.url).searchParams.get('state')}`,
          302
        )
      )
    );

    const response = await handleSignInRequest(
      new Request(`${SITE}/mcp/oauth/authorize?state=sample`)
    );

    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe(
      `${SITE}/connect?state=sample`
    );
  });

  it('refuses an unknown path without contacting Convex', async () => {
    const response = await handleSignInRequest(
      new Request(`${SITE}/mcp/oauth/unknown`)
    );

    expect(response.status).toBe(404);
  });
});

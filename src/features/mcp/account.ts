import { mcpAccountTools } from '@/convex/model/users/mcp/tools';

import {
  answerTaskRequest,
  canAnswerWithTask,
  parseTaskRequest,
  toCreatedTask,
} from './tasks';

/** What the Convex MCP component reads, except Origin: it refuses browser origins it does not know. */
const FORWARDED_HEADERS = [
  'Accept',
  'Authorization',
  'Content-Type',
  'MCP-Protocol-Version',
  'Mcp-Method',
  'Mcp-Name',
];

const SIGN_IN_PATHS = new Set([
  '/.well-known/oauth-authorization-server',
  '/.well-known/oauth-protected-resource',
  '/.well-known/oauth-protected-resource/mcp',
  '/mcp/oauth/authorize',
  '/mcp/oauth/device',
  '/mcp/oauth/register',
  '/mcp/oauth/revoke',
  '/mcp/oauth/token',
]);

/** Convex serves HTTP actions beside the deployment: `.convex.site`, or the next port locally. */
function getConvexSiteUrl() {
  return (process.env.NEXT_PUBLIC_CONVEX_URL ?? '')
    .replace(/\/$/u, '')
    .replace(/\.convex\.cloud$/u, '.convex.site')
    .replace(/:3210$/u, ':3211');
}

function isAccountToolCall(message: unknown) {
  const { method, params } = (message ?? {}) as {
    method?: unknown;
    params?: { name?: unknown };
  };

  return (
    method === 'tools/call' &&
    typeof params?.name === 'string' &&
    Object.hasOwn(mcpAccountTools, params.name)
  );
}

async function forwardToConvex(request: Request) {
  const { pathname, search } = new URL(request.url);
  const headers = new Headers();

  for (const name of FORWARDED_HEADERS) {
    const value = request.headers.get(name);
    if (value) {
      headers.set(name, value);
    }
  }

  const response = await fetch(`${getConvexSiteUrl()}${pathname}${search}`, {
    body: request.method === 'POST' ? await request.text() : undefined,
    cache: 'no-store',
    headers,
    method: request.method,
    redirect: 'manual',
  });

  // fetch has already decompressed the body, so these no longer describe it.
  const responseHeaders = new Headers(response.headers);
  responseHeaders.delete('Content-Encoding');
  responseHeaders.delete('Content-Length');
  responseHeaders.delete('Transfer-Encoding');

  return new Response(response.body, {
    headers: responseHeaders,
    status: response.status,
    statusText: response.statusText,
  });
}

/**
 * Sends account tool calls to Convex, signed in or not, so its sign-in and
 * permission challenges reach the client as is. The catalog answers the rest.
 * A client that supports tasks also hears back when a new draft is ready.
 */
export function createAccountForwarder(
  handleCatalog: (request: Request) => Promise<Response>
) {
  return async (request: Request) => {
    // An agent that opens the address without an MCP client gets the setup guide.
    if (
      request.method === 'GET' &&
      !request.headers.get('Accept')?.includes('text/event-stream')
    ) {
      return await forwardToConvex(request);
    }

    if (request.method === 'POST') {
      const body: unknown = await request
        .clone()
        .json()
        .catch(() => null);

      const taskRequest = parseTaskRequest(body);

      if (taskRequest) {
        return await answerTaskRequest(request, {
          callDraftTool: forwardToConvex,
          taskRequest,
        });
      }

      if ([body].flat().some(isAccountToolCall)) {
        const response = await forwardToConvex(request);

        return canAnswerWithTask(body)
          ? await toCreatedTask(response)
          : response;
      }
    }

    return await handleCatalog(request);
  };
}

/** Serves OAuth sign-in and its discovery documents from the site's address. */
export async function handleSignInRequest(request: Request) {
  if (!SIGN_IN_PATHS.has(new URL(request.url).pathname)) {
    return Response.json({ error: 'Not found' }, { status: 404 });
  }

  return await forwardToConvex(request);
}

import { http, HttpResponse } from 'msw';

import { server } from '../src/test/msw';

const TRANSCRIPTS_API_URL =
  'https://transcripts.lukemcdonald.com/api/transcripts';

/** The `ai` package pins this route and its spec version; an SDK bump that changes the format fails these fixtures. */
const AI_GATEWAY_URL = 'https://ai-gateway.vercel.sh/v4/ai/language-model';

interface RecordedRequest {
  body: unknown;
  headers: Headers;
}

async function toRecordedRequest(request: Request): Promise<RecordedRequest> {
  const text = await request.clone().text();

  return {
    body: text ? (JSON.parse(text) as unknown) : null,
    headers: request.headers,
  };
}

/** Answers the transcripts API with `respond` and records every request it gets. */
export function serveTranscriptsApi(
  respond: (body: unknown) => Response
): RecordedRequest[] {
  const requests: RecordedRequest[] = [];

  server.use(
    http.post(TRANSCRIPTS_API_URL, async ({ request }) => {
      const recorded = await toRecordedRequest(request);

      requests.push(recorded);

      return respond(recorded.body);
    })
  );

  return requests;
}

/** Answers GET requests for a ministry page and records every request it gets. */
export function serveMinistryPage(
  url: string,
  respond: () => Response | Promise<Response>
): RecordedRequest[] {
  const requests: RecordedRequest[] = [];

  server.use(
    http.get(url, async ({ request }) => {
      requests.push(await toRecordedRequest(request));

      return await respond();
    })
  );

  return requests;
}

/** `error` answers with a non-retryable 400, so the AI SDK fails at once instead of backing off. A function runs when the request arrives. */
type AiGatewayReply<Value> = Value | 'error' | (() => Promise<Value>);

export interface AiGatewayReplies {
  details?: AiGatewayReply<{
    format: string;
    scripture: string;
    speakerName: string;
    title: string;
    topics: string[];
  }>;
  study?: AiGatewayReply<string>;
  summary?: AiGatewayReply<{ flags: string[]; summary: string }>;
}

type AiGatewayKind = keyof AiGatewayReplies;

interface AiGatewayRequestBody {
  responseFormat?: {
    schema?: { properties?: Record<string, unknown> };
    type?: string;
  };
}

/** Summary and details ask for JSON with their own schema; study asks for plain text. */
function toAiGatewayKind(body: AiGatewayRequestBody): AiGatewayKind {
  const properties = body.responseFormat?.schema?.properties ?? {};

  if (body.responseFormat?.type !== 'json') {
    return 'study';
  }

  return 'topics' in properties ? 'details' : 'summary';
}

function buildAiGatewayResult(text: string) {
  return {
    content: [{ text, type: 'text' }],
    finishReason: { raw: 'stop', unified: 'stop' },
    usage: {
      inputTokens: {
        cacheRead: 0,
        cacheWrite: 0,
        noCache: 100,
        total: 100,
      },
      outputTokens: { reasoning: 0, text: 50, total: 50 },
    },
    warnings: [],
  };
}

interface AiGatewayRequest extends RecordedRequest {
  kind: AiGatewayKind;
}

/** Answers the Vercel AI Gateway by request kind and records every request it gets. A kind with no reply is left unhandled. */
export function serveAiGateway(replies: AiGatewayReplies): AiGatewayRequest[] {
  const requests: AiGatewayRequest[] = [];

  server.use(
    http.post(AI_GATEWAY_URL, async ({ request }) => {
      const recorded = await toRecordedRequest(request);
      const kind = toAiGatewayKind(recorded.body as AiGatewayRequestBody);
      const planned = replies[kind];

      requests.push({ ...recorded, kind });

      if (planned === undefined) {
        return;
      }

      const reply = typeof planned === 'function' ? await planned() : planned;

      if (reply === 'error') {
        return HttpResponse.json(
          { error: { message: 'Bad request', type: 'invalid_request_error' } },
          { status: 400 }
        );
      }

      return HttpResponse.json(
        buildAiGatewayResult(
          typeof reply === 'string' ? reply : JSON.stringify(reply)
        )
      );
    })
  );

  return requests;
}

import { z } from 'zod';

/**
 * MCP tasks let a chat hear back about work that outlives the call that started
 * it: the client keeps asking until the task ends, then gives the model the result.
 * https://modelcontextprotocol.io/extensions/tasks/overview
 *
 * The draft talk is the task, so its ID is the task ID and nothing else is stored.
 */
export const TASKS_EXTENSION = 'io.modelcontextprotocol/tasks';

const INTERNAL_ERROR = -32_603;
const INVALID_PARAMS = -32_602;
const POLL_INTERVAL_MS = 10_000;

/** How `@convex-dev/mcp` words a crash, as opposed to a refusal with a reason. */
const CRASH_TEXT = 'Tool "get_draft_talk" failed. Please try again later.';

const rpcId = z.union([z.number(), z.string()]);

const createTalkCallSchema = z.object({
  method: z.literal('tools/call'),
  params: z.object({
    _meta: z.object({
      'io.modelcontextprotocol/clientCapabilities': z.object({
        extensions: z.object({ [TASKS_EXTENSION]: z.looseObject({}) }),
      }),
    }),
    name: z.literal('create_talk'),
  }),
});

const taskRequestSchema = z.object({
  id: rpcId,
  method: z.enum(['tasks/cancel', 'tasks/get', 'tasks/update']),
  params: z
    .object({
      _meta: z.unknown().optional(),
      taskId: z.string().optional().catch(undefined),
    })
    .optional(),
});

/** What a task reads from a `create_talk` or `get_draft_talk` reply. Everything else passes through. */
const draftReplySchema = z.object({
  id: rpcId,
  result: z.looseObject({
    content: z.array(z.looseObject({ text: z.string().optional() })),
    isError: z.boolean().optional(),
    structuredContent: z
      .looseObject({
        progress: z.looseObject({ state: z.string() }),
        talk: z.looseObject({
          createdAt: z.string(),
          editUrl: z.string(),
          talkId: z.string(),
        }),
      })
      .optional(),
  }),
});

type DraftReply = z.infer<typeof draftReplySchema>;
type TaskRequest = z.infer<typeof taskRequestSchema>;

/** Whether this is a `create_talk` call from a client that can follow a task. */
export function canAnswerWithTask(message: unknown) {
  return createTalkCallSchema.safeParse(message).success;
}

export function parseTaskRequest(message: unknown) {
  return taskRequestSchema.safeParse(message).data ?? null;
}

function replyWithError(args: {
  code: number;
  id: number | string;
  message: string;
}) {
  const { code, id, message } = args;

  return Response.json({ error: { code, message }, id, jsonrpc: '2.0' });
}

function hasCrashed({ result }: DraftReply) {
  return (
    result.isError === true &&
    result.content.some((part) => part.text === CRASH_TEXT)
  );
}

function buildTask(args: { reply: DraftReply; taskId: string }) {
  const { reply, taskId } = args;
  const draft = reply.result.structuredContent;
  const now = new Date().toISOString();
  const task = {
    createdAt: draft?.talk.createdAt ?? now,
    lastUpdatedAt: now,
    pollIntervalMs: POLL_INTERVAL_MS,
    taskId,
    ttlMs: null,
  };

  if (draft?.progress.state === 'working') {
    return {
      ...task,
      status: 'working',
      statusMessage: `The draft is created and can be opened now: ${draft.talk.editUrl}. The transcript, summary, study questions, and suggested details are still being drafted.`,
    };
  }

  // Failed steps and work that needs the admin also end the task, so the chat hears the reason.
  const { _meta, resultType: _resultType, ...result } = reply.result;

  return { ...task, result, status: 'completed' };
}

function replyWithTask(args: {
  reply: DraftReply;
  resultType: 'complete' | 'task';
  taskId: string;
}) {
  const { reply, resultType, taskId } = args;

  return Response.json({
    id: reply.id,
    jsonrpc: '2.0',
    result: {
      ...buildTask({ reply, taskId }),
      _meta: reply.result._meta,
      resultType,
    },
  });
}

/** Null for sign-in challenges and protocol errors, which go to the client as they are. */
async function parseDraftReply(response: Response) {
  if (!response.ok) {
    return null;
  }

  const body: unknown = await response
    .clone()
    .json()
    .catch(() => null);

  return draftReplySchema.safeParse(body).data ?? null;
}

/** Turns a `create_talk` reply into a task while its drafting is still running. */
export async function toCreatedTask(response: Response) {
  const reply = await parseDraftReply(response);
  const draft = reply?.result.structuredContent;

  return reply && draft?.progress.state === 'working'
    ? replyWithTask({ reply, resultType: 'task', taskId: draft.talk.talkId })
    : response;
}

/**
 * Answers a client that is following a task. `callDraftTool` sends the request
 * on as a `get_draft_talk` call, so every check passes the same sign-in, scope,
 * and admin checks as the tool.
 */
export async function answerTaskRequest(
  request: Request,
  args: {
    callDraftTool: (request: Request) => Promise<Response>;
    taskRequest: TaskRequest;
  }
) {
  const { id, method, params } = args.taskRequest;

  // A draft can only be stopped on its edit page, and a task never asks a question.
  if (method !== 'tasks/get') {
    return Response.json({
      id,
      jsonrpc: '2.0',
      result: { resultType: 'complete' },
    });
  }

  const taskId = params?.taskId;

  if (!taskId) {
    return replyWithError({
      code: INVALID_PARAMS,
      id,
      message: 'taskId is required.',
    });
  }

  const headers = new Headers(request.headers);
  headers.set('Mcp-Method', 'tools/call');
  headers.set('Mcp-Name', 'get_draft_talk');

  const response = await args.callDraftTool(
    new Request(request.url, {
      body: JSON.stringify({
        id,
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          _meta: params._meta,
          arguments: { talk: taskId },
          name: 'get_draft_talk',
        },
      }),
      headers,
      method: 'POST',
    })
  );
  const reply = await parseDraftReply(response);

  // Clients ask again after an error, but never after a task has ended.
  if (reply && hasCrashed(reply)) {
    return replyWithError({
      code: INTERNAL_ERROR,
      id,
      message: 'The draft could not be checked. Ask again.',
    });
  }

  return reply
    ? replyWithTask({ reply, resultType: 'complete', taskId })
    : response;
}

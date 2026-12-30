import { randomUUID } from 'node:crypto';

import { scheduleServerTrack } from '@/services/analytics/server';
import { reportUnexpectedError } from '@/services/errors';

interface ToolArgs {
  query?: unknown;
  search?: unknown;
}

interface ToolExtra {
  http?: { req?: Request };
}

function text(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

export function withToolTracking<H>(toolName: string, handler: H): H {
  return (async (args: ToolArgs, extra: ToolExtra = {}) => {
    const startedAt = performance.now();
    const finish = (success: boolean, error?: string) =>
      scheduleServerTrack(() => ({
        anonymousId: randomUUID(),
        event: 'mcp_tool_called',
        properties: {
          duration_ms: Math.round(performance.now() - startedAt),
          error,
          query: text(args.query) ?? text(args.search),
          success,
          tool_name: toolName,
          user_agent: extra.http?.req?.headers.get('user-agent') ?? undefined,
        },
      }));

    try {
      const result = await (
        handler as (
          a: ToolArgs,
          e?: ToolExtra
        ) => Promise<{ isError?: boolean }>
      )(args, extra);
      finish(!result.isError, result.isError ? 'TOOL_ERROR' : undefined);

      return result;
    } catch (error) {
      finish(false, 'EXCEPTION');

      return {
        content: [{ text: reportUnexpectedError(error), type: 'text' }],
        isError: true,
      };
    }
  }) as H;
}

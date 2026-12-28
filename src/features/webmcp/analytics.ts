import { track } from '@/services/analytics';

export function withToolTracking<Input, Result extends object>(
  toolName: string,
  execute: (input: Input) => Promise<Result> | Result
) {
  return async (input: Input) => {
    try {
      const result = await execute(input);
      const error =
        'code' in result && typeof result.code === 'string'
          ? result.code
          : undefined;

      track('webmcp_tool_called', {
        ...(error ? { error } : {}),
        success: !error,
        tool_name: toolName,
      });

      return result;
    } catch (error) {
      track('webmcp_tool_called', {
        error: 'EXCEPTION',
        success: false,
        tool_name: toolName,
      });

      throw error;
    }
  };
}
